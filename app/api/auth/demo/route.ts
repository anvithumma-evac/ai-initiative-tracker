import { NextResponse } from "next/server";
import { SESSION, SESSION_SECONDS, demoEmail, demoLogin, makeSession, secureCookies, siteOrigin } from "@/lib/auth";

// Demo sign-in (DEMO_LOGIN=1, no Google keys yet): sign in as the demo AI team member or the demo requester.
export async function POST(req: Request) {
  if (!demoLogin()) return new Response("Not found", { status: 404 });
  const role = (await req.formData().catch(() => null))?.get("role") === "team" ? "team" : "requester";
  const res = NextResponse.redirect(new URL(role === "team" ? "/team" : "/", siteOrigin(req)), 303);
  res.cookies.set(SESSION, makeSession(demoEmail(role)), { httpOnly: true, sameSite: "lax", secure: secureCookies(), maxAge: SESSION_SECONDS, path: "/" });
  return res;
}
