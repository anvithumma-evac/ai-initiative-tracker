import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isTeam } from "./roles";

// Google sign-in limited to one email domain, using a signed cookie (no auth library).
// Needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and AUTH_SECRET (a long random string).

export const SESSION = "tracker_session";
export const SESSION_SECONDS = 12 * 3600; // sign in again after 12 hours
export const allowedDomain = () => (process.env.ALLOWED_EMAIL_DOMAIN || "evidenceaction.org").toLowerCase();
export const authConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.AUTH_SECRET);
// shortcut: team-password sign-in until Google keys exist. DEMO_LOGIN=1 plus TEAM_PASSWORD: type a TEAM_EMAILS
// address and the shared password. Anyone with the password can sign in as any team member.
// Turns itself off once Google keys are set.
export const demoLogin = () => process.env.DEMO_LOGIN === "1" && !!process.env.AUTH_SECRET && !!process.env.TEAM_PASSWORD && !(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
/** AI team member? On a dev machine without sign-in settings the stand-in user counts as team. */
export const teamUser = (email: string) => isTeam(email) || (!authConfigured() && email === "local@dev");
export const secureCookies = () => process.env.NODE_ENV === "production";

// In password mode the password is part of the key, so changing it (or switching to Google) signs everyone out.
const sign = (v: string) =>
  createHmac("sha256", process.env.AUTH_SECRET! + (demoLogin() ? "\0" + process.env.TEAM_PASSWORD : "")).update(v).digest("base64url");

/** Constant-time check of the shared team password. */
export function passwordOk(given: string) {
  const want = createHmac("sha256", "pw").update(process.env.TEAM_PASSWORD ?? "").digest();
  return !!process.env.TEAM_PASSWORD && timingSafeEqual(want, createHmac("sha256", "pw").update(given).digest());
}

export function makeSession(email: string) {
  const body = Buffer.from(JSON.stringify({ email, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })).toString("base64url");
  return `${body}.${sign(body)}`;
}

/** The public address of the site, so the Google redirect matches behind Vercel's proxy. */
export function siteOrigin(req: Request) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}

/**
 * Signed-in user's email, or null. Without sign-in settings: a stand-in user on a dev machine
 * (so it still runs locally), nobody in production (fails closed).
 */
export async function currentUser(): Promise<string | null> {
  if (!authConfigured() && !demoLogin()) return process.env.NODE_ENV === "production" ? null : process.env.DEV_USER?.toLowerCase() || "local@dev"; // DEV_USER: try the requester view locally
  const raw = (await cookies()).get(SESSION)?.value;
  const [body, mac] = raw?.split(".") ?? [];
  if (!body || !mac) return null;
  const want = Buffer.from(sign(body)), got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const { email, exp } = JSON.parse(Buffer.from(body, "base64url").toString()) as { email: string; exp: number };
    // Team members may be on a partner's domain (listed by full address in TEAM_EMAILS).
    return exp > Date.now() / 1000 && (email.endsWith(`@${allowedDomain()}`) || isTeam(email)) ? email : null;
  } catch { return null; }
}
