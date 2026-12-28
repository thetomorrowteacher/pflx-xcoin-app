// Server-side identity check for host-only actions. The browser sends its
// PFLX sign-in pass (localStorage pflx_auth_v1 → header x-pflx-token); the
// pflx-auth Edge Function verifies it and returns the live role.
const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hyxiagexyptzvetqjmnj.supabase.co";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh5eGlhZ2V4eXB0enZldHFqbW5qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQwODM4MTYsImV4cCI6MjA4OTY1OTgxNn0.hqHVlRu775dZfJrKxSFMNEPhANu5EFm7gJpaJ3RnbnY";

export interface Verified { id: string; brand: string; role: string; isHost: boolean }
const cache = new Map<string, { v: Verified | null; at: number }>();

export async function verifyRequest(req: Request): Promise<Verified | null> {
  const tok = (req.headers.get("x-pflx-token") || "").trim();
  if (!tok || tok.length > 4000) return null;
  const hit = cache.get(tok);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.v;
  let v: Verified | null = null;
  try {
    const r = await fetch(BASE + "/functions/v1/pflx-auth", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + ANON },
      body: JSON.stringify({ action: "verify", token: tok }),
    });
    const d = await r.json();
    if (d?.ok && d.player) {
      const role = String(d.player.role || "");
      v = { id: d.player.id, brand: d.player.brand, role, isHost: /^(admin|host|master|instructor)$/i.test(role) };
    }
  } catch { v = null; }
  cache.set(tok, { v, at: Date.now() });
  return v;
}

export async function requireHost(req: Request): Promise<Verified | { error: string; status: number }> {
  const v = await verifyRequest(req);
  if (!v) return { error: "Sign in again — your PFLX pass is missing or expired.", status: 401 };
  if (!v.isHost) return { error: "Only hosts can do this.", status: 403 };
  return v;
}
