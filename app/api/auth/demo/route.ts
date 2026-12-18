import { NextResponse } from "next/server";
import { SESSION, SESSION_SECONDS, demoLogin, makeSession, passwordOk, secureCookies, siteOrigin } from "@/lib/auth";
import { sameOrigin } from "@/lib/guard";
import { workEmail } from "@/lib/requestForm";
import { isTeam } from "@/lib/roles";
import { recordSignInFailure, signInBlocked } from "@/lib/store";

// Team-password sign-in (DEMO_LOGIN=1 and TEAM_PASSWORD, no Google keys yet). Only TEAM_EMAILS can sign in.
// The answer never says whether the email or the password was wrong.
export async function POST(req: Request) {
  if (!demoLogin()) return new Response("Not found", { status: 404 });
  const back = (error: string) => NextResponse.redirect(new URL(`/team?error=${error}`, siteOrigin(req)), 303);
  if (!sameOrigin(req)) return back("failed"); // another site can't sign someone in to our account

  // Vercel sets x-forwarded-for itself, so callers can't fake it there.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const blocked = await signInBlocked(ip).catch((e) => { console.error("Sign-in limit:", e); return false; });
  if (blocked) return back("locked");

  const form = await req.formData().catch(() => null);
  // Plain ASCII only, so look-alike letters can't match a team email. Any domain: TEAM_EMAILS may list partners' addresses.
  const email = workEmail(form?.get("email"));
  const passOk = passwordOk(String(form?.get("password") ?? "")); // checked even for unknown emails, so timing doesn't tell
  if (!email || !isTeam(email) || !passOk) {
    await recordSignInFailure(ip).catch((e) => console.error("Sign-in limit:", e));
    return back("password");
  }
  const res = NextResponse.redirect(new URL("/team", siteOrigin(req)), 303);
  res.cookies.set(SESSION, makeSession(email), { httpOnly: true, sameSite: "lax", secure: secureCookies(), maxAge: SESSION_SECONDS, path: "/" });
  return res;
}
