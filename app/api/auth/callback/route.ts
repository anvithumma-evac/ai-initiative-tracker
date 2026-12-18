import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION, SESSION_SECONDS, allowedDomain, authConfigured, makeSession, secureCookies, siteOrigin } from "@/lib/auth";

const fail = (req: Request, error: "failed" | "domain") => NextResponse.redirect(new URL(`/team?error=${error}`, siteOrigin(req)));

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const code = q.get("code"), state = (await cookies()).get("oauth_state")?.value;
  if (!authConfigured() || !code || !state || state !== q.get("state")) return fail(req, "failed");

  // The token comes straight from Google over TLS, so its claims can be trusted without checking a signature.
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, cache: "no-store",
    body: new URLSearchParams({
      code, grant_type: "authorization_code", client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: `${siteOrigin(req)}/api/auth/callback`,
    }),
  });
  const { id_token } = (await tokenRes.json().catch(() => ({}))) as { id_token?: string };
  if (!tokenRes.ok || !id_token) return fail(req, "failed");

  const claims = JSON.parse(Buffer.from(id_token.split(".")[1] ?? "", "base64url").toString() || "{}") as
    { aud?: string; email?: string; email_verified?: boolean; hd?: string };
  const email = String(claims.email ?? "").toLowerCase();
  // hd is set only for accounts the organization's Google Workspace manages, so a personal Google account
  // that merely uses a work address can't get in.
  if (claims.aud !== process.env.GOOGLE_CLIENT_ID || !claims.email_verified || claims.hd !== allowedDomain()
    || !email.endsWith(`@${allowedDomain()}`)) {
    return fail(req, "domain");
  }

  const res = NextResponse.redirect(new URL("/team", siteOrigin(req))); // non-team people are sent on to the form
  res.cookies.set(SESSION, makeSession(email), { httpOnly: true, sameSite: "lax", secure: secureCookies(), maxAge: SESSION_SECONDS, path: "/" });
  res.cookies.set("oauth_state", "", { maxAge: 0, path: "/api/auth" });
  return res;
}
