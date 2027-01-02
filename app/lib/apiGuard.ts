// Checks who is calling an /api route. Used by middleware.ts for every request. Shared by DarkCampus and
// X-Coin: keep both copies the same. Each app's own list of who may call what is in apiRules.ts.
//
// A caller proves who they are with one of:
//   x-pflx-session  the 1-hour session (public/pflx-db-pass.js adds it), checked here against the public keys
//   x-pflx-token    the PFLX sign-in pass, checked by the sign-in server
// Turned on with the server setting PFLX_REQUIRE_SIGNIN=1. Until then requests pass as before, but a
// caller who did prove who they are is still named to the route.
const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hyxiagexyptzvetqjmnj.supabase.co";
// Public key (the same one in every PFLX page); the server setting wins if set.
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh5eGlhZ2V4eXB0enZldHFqbW5qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQwODM4MTYsImV4cCI6MjA4OTY1OTgxNn0.hqHVlRu775dZfJrKxSFMNEPhANu5EFm7gJpaJ3RnbnY";

import { RULES, type Rule } from "./apiRules";

export type Who = { id: string; role: string; brand: string; isHost: boolean };

const HOST = /^(admin|host|master|instructor)$/i;

export function ruleFor(path: string, method: string): Rule {
  let p = path;
  try { p = decodeURIComponent(path); } catch { return "host"; }
  const r = RULES[p.replace(/\/+$/, "")];
  return (r && r[method === "HEAD" ? "GET" : (method as "GET")]) || "player";
}

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const parse = (s: string) => JSON.parse(new TextDecoder().decode(bytes(s)));
const made = (id: unknown, role: unknown, brand: unknown): Who =>
  ({ id: String(id), role: String(role || "player"), brand: String(brand || ""), isHost: HOST.test(String(role || "")) });

let keys: { at: number; list: (JsonWebKey & { kid?: string })[] } = { at: 0, list: [] };
async function publicKey(kid: string) {
  const old = Date.now() - keys.at;
  let k = keys.list.find((x) => x.kid === kid);
  if (old > 10 * 60_000 || (!k && old > 30_000)) {
    try {
      const d = await (await fetch(BASE + "/auth/v1/.well-known/jwks.json", { cache: "no-store" })).json();
      if (Array.isArray(d?.keys)) keys = { at: Date.now(), list: d.keys };
    } catch { /* keep the keys we have */ }
    k = keys.list.find((x) => x.kid === kid);
  }
  return k;
}
export async function fromSession(tok: string): Promise<Who | null> {
  try {
    const [h, c, s] = tok.split(".");
    const head = parse(h);
    if (!s || head.alg !== "ES256" || !head.kid) return null;
    const jwk = await publicKey(head.kid);
    if (!jwk || jwk.kty !== "EC") return null;
    const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, bytes(s), new TextEncoder().encode(h + "." + c)))) return null;
    const p = parse(c);
    if (p.iss !== BASE + "/auth/v1" || p.aud !== "authenticated" || !p.pflx_id || !(p.exp * 1000 > Date.now())) return null;
    return made(p.pflx_id, p.pflx_role, p.pflx_brand);
  } catch { return null; }
}

const seen = new Map<string, { who: Who; at: number }>();
export async function fromPass(tok: string): Promise<Who | null> {
  const hit = seen.get(tok);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.who;
  try {
    const r = await fetch(BASE + "/functions/v1/pflx-auth", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + ANON },
      body: JSON.stringify({ action: "verify", token: tok }),
    });
    const d = await r.json();
    if (!d?.ok || !d.player) return null;
    const who = made(d.player.id, d.player.role, d.player.brand);
    if (seen.size > 2000) seen.clear();
    seen.set(tok, { who, at: Date.now() });
    return who;
  } catch { return null; }
}

export async function whoIs(h: Headers): Promise<Who | null> {
  const ses = (h.get("x-pflx-session") || "").trim(), pass = (h.get("x-pflx-token") || "").trim();
  if (ses && ses.length < 4000) { const w = await fromSession(ses); if (w) return w; }
  return pass && pass.length < 4000 ? fromPass(pass) : null;
}

// Vercel sends CRON_SECRET with its scheduled calls.
export function isCron(h: Headers): boolean {
  const secret = process.env.CRON_SECRET;
  return !!secret && h.get("authorization") === "Bearer " + secret;
}
export const required = () => process.env.PFLX_REQUIRE_SIGNIN === "1";

/** null = let it through; otherwise the refusal to send. */
export function refuse(rule: Rule, who: Who | null, cron: boolean): { status: number; error: string } | null {
  if (rule === "open" || (rule === "cron" && cron)) return null;
  if (!who) return { status: 401, error: "Sign in to PFLX again, then retry." };
  if (rule === "host" && !who.isHost) return { status: 403, error: "Only hosts can do this." };
  return null;
}
