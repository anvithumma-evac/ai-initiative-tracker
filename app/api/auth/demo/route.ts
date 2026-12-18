import { NextResponse } from "next/server";
import { SESSION, SESSION_SECONDS, demoLogin, makeSession, passwordOk, secureCookies, siteOrigin } from "@/lib/auth";
import { isTeam } from "@/lib/roles";

// Team-password sign-in (DEMO_LOGIN=1 and TEAM_PASSWORD, no Google keys yet). Only TEAM_EMAILS can sign in.
// The answer never says whether the email or the password was wrong.
export async function POST(req: Request) {
  if (!demoLogin()) return new Response("Not found", { status: 404 });
  const form = await req.formData().catch(() => null);
  const email = String(form?.get("email") ?? "").trim().toLowerCase();
  const passOk = passwordOk(String(form?.get("password") ?? "")); // checked even for unknown emails, so timing doesn't tell
  if (!isTeam(email) || !passOk) return NextResponse.redirect(new URL("/team?error=password", siteOrigin(req)), 303);
  const res = NextResponse.redirect(new URL("/team", siteOrigin(req)), 303);
  res.cookies.set(SESSION, makeSession(email), { httpOnly: true, sameSite: "lax", secure: secureCookies(), maxAge: SESSION_SECONDS, path: "/" });
  return res;
}
