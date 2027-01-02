// Server-side identity check for host-only actions. middleware.ts has already checked
// the caller's PFLX session or sign-in pass (see apiGuard.ts); this reads its answer.
import { caller, type Caller } from "./caller";

export async function requireHost(req: Request): Promise<Caller | { error: string; status: number }> {
  const v = caller(req);
  if (!v) return { error: "Sign in again — your PFLX pass is missing or expired.", status: 401 };
  if (!v.isHost) return { error: "Only hosts can do this.", status: 403 };
  return v;
}
