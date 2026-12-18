import { NextResponse } from "next/server";
import { SESSION, SESSION_SECONDS, demoLogin, demoRequester, makeSession, passwordOk, secureCookies, siteOrigin } from "@/lib/auth";
import { isTeam } from "@/lib/roles";

// Team-password sign-in (DEMO_LOGIN=1 and TEAM_PASSWORD, no Google keys yet).
export async function POST(req: Request) {
  if (!demoLogin()) return new Response("Not found", { status: 404 });
  const form = await req.formData().catch(() => null);
  const email = String(form?.get("email") ?? "").toLowerCase();
  const known = isTeam(email) || email === demoRequester();
  if (!known || !passwordOk(String(form?.get("password") ?? ""))) {
    return NextResponse.redirect(new URL("/?error=password", siteOrigin(req)), 303);
  }
  const res = NextResponse.redirect(new URL(isTeam(email) ? "/team" : "/", siteOrigin(req)), 303);
  res.cookies.set(SESSION, makeSession(email), { httpOnly: true, sameSite: "lax", secure: secureCookies(), maxAge: SESSION_SECONDS, path: "/" });
  return res;
}
