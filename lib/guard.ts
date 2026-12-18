import "server-only";
import { NextResponse } from "next/server";
import { currentUser, teamUser } from "./auth";
import { storeReady } from "./store";

/** True when the request was sent from a page of this site (stops other sites posting forms here). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return !!origin && !!host && new URL(origin).host === host; } catch { return false; /* "null" origin */ }
}

/** For any write: needs a database and a same-origin request. Returns the error response, or null when fine. */
export function openGuard(req: Request): NextResponse | null {
  if (!storeReady()) return NextResponse.json({ error: "Saving isn't set up yet (no DATABASE_URL)." }, { status: 503 });
  return sameOrigin(req) ? null : NextResponse.json({ error: "Bad origin" }, { status: 403 });
}

/** openGuard plus a signed-in user. Returns the user's email, or the error response. */
export async function writeGuard(req: Request): Promise<{ user: string } | NextResponse> {
  const bad = openGuard(req); if (bad) return bad;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  return { user };
}

/** writeGuard plus: only the AI team may continue. */
export async function teamGuard(req: Request) {
  const g = await writeGuard(req);
  if (g instanceof NextResponse) return g;
  return teamUser(g.user) ? g : NextResponse.json({ error: "Only the AI team can do this." }, { status: 403 });
}

export function clean(v: unknown, max = 200): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
