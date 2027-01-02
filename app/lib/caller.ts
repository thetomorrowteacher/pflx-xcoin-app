// Who is calling, as checked by middleware.ts. Anything a browser sends under these names is removed there first.
export type Caller = { id: string; brand: string; isHost: boolean };

export function caller(req: Request): Caller | null {
  const id = req.headers.get("x-pflx-who-id");
  if (!id) return null;
  return {
    id: decodeURIComponent(id),
    brand: decodeURIComponent(req.headers.get("x-pflx-who-brand") || ""),
    isHost: req.headers.get("x-pflx-who-host") === "1",
  };
}
const same = (a: unknown, b: unknown) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

/** May this caller act under this brand name? Hosts may use any name. With no checked caller, the sign-in rule has already decided. */
export function mayActAs(who: Caller | null, brand: unknown): boolean {
  return !who || who.isHost || !who.brand || same(who.brand, brand);
}
/** "host" in a request counts only when the checked caller is a host. */
export function claimedRole(who: Caller | null, role: unknown): "host" | "orgAdmin" | "player" {
  if (role === "host") return !who || who.isHost ? "host" : "player";
  return role === "orgAdmin" ? "orgAdmin" : "player";
}
