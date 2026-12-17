import { allowedDomain, authConfigured, demoLogin } from "@/lib/auth";

const MESSAGES: Record<string, string> = {
  domain: `That account isn't an @${allowedDomain()} account. Sign in with your Evidence Action Google account.`,
  failed: "Sign-in didn't work. Please try again.",
};

export default function SignIn({ error }: { error?: string }) {
  return (
    <>
      <header className="top"><div className="top-inner"><div className="top-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/horizontal-lockup.png" alt="Evidence Action" />
        <span className="crumb">AI initiative tracker</span>
      </div></div></header>
      <main className="shell">
        <p className="eyebrow">Sign in</p>
        <h1>AI initiative <strong>tracker</strong></h1>
        <p className="lede">Send a request to the AI team, or see where your earlier requests stand.</p>
        {error && MESSAGES[error] && <p className="banner" role="alert">{MESSAGES[error]}</p>}
        {authConfigured()
          ? <p><a className="btn primary" href="/api/auth/login">Sign in with Google</a></p>
          : demoLogin()
          ? <form method="post" action="/api/auth/demo" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button className="btn primary" type="submit" name="role" value="team">Continue as AI team (demo)</button>
              <button className="btn" type="submit" name="role" value="requester">Continue as requester (demo)</button>
            </form>
          : <p className="banner">Sign-in isn&apos;t set up yet. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and AUTH_SECRET.</p>}
      </main>
      <div className="foot" aria-hidden="true" />
    </>
  );
}
