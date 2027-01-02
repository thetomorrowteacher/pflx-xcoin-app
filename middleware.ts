import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isCron, refuse, required, ruleFor, whoIs } from "./app/lib/apiGuard";

/**
 * Checks who is calling every /api route (app/lib/apiGuard.ts) and names them to the route
 * in x-pflx-who-* headers, which a browser can't set itself.
 */
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const origin = request.headers.get("origin") || "*";

  if (request.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, x-pflx-session, x-pflx-token, x-pflx-email-secret",
        "Access-Control-Max-Age": "600",
      },
    });
  }

  const headers = new Headers(request.headers);
  // Blanked, not deleted: the Cloudflare build passes on changed headers but not removed ones.
  for (const k of ["x-pflx-who-id", "x-pflx-who-brand", "x-pflx-who-host"]) headers.set(k, "");
  const who = await whoIs(request.headers);
  if (required()) {
    const no = refuse(ruleFor(path, request.method), who, isCron(request.headers));
    if (no) return NextResponse.json({ error: no.error }, { status: no.status, headers: { "Access-Control-Allow-Origin": origin } });
  }
  if (who) {
    headers.set("x-pflx-who-id", encodeURIComponent(who.id));
    headers.set("x-pflx-who-brand", encodeURIComponent(who.brand));
    headers.set("x-pflx-who-host", who.isHost ? "1" : "0");
  }
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/api/:path*"] };
