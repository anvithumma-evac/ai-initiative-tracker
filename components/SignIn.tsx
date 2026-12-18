import { allowedDomain, authConfigured, demoLogin } from "@/lib/auth";
import { PasswordInput } from "./ui";

const MESSAGES: Record<string, string> = {
  password: "That email or password didn't work. Check both and try again.",
  domain: `That account isn't an @${allowedDomain()} account. Sign in with your Evidence Action Google account.`,
  failed: "Sign-in didn't work. Try again.",
  locked: "Too many sign-in attempts. Wait 15 minutes, then try again.",
};

// Sign-in for the AI team's page. The request form itself needs no sign-in.
export default function SignIn({ error }: { error?: string }) {
  return (
    <>
      <header className="top"><div className="top-inner"><div className="top-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/horizontal-lockup-reversed.png" alt="Evidence Action" />
        <span className="crumb">AI initiative tracker</span>
        <div className="who"><a className="close" href="/">Request form</a></div>
      </div></div></header>
      <main className="shell">
        <h1>AI team sign in</h1>
        <p className="lede">This page is for the AI team. Want to ask for an AI project? <a href="/">Send a request</a>, no sign-in needed.</p>
        {error && MESSAGES[error] && <p className="banner" role="alert">{MESSAGES[error]}</p>}
        {authConfigured()
          ? <p><a className="btn primary" href="/api/auth/login">Sign in with Google</a></p>
          : demoLogin()
          ? <form method="post" action="/api/auth/demo" className="signin">
              <label className="lab">Work email
                <input className="input" name="email" type="email" required autoComplete="username" placeholder={`you@${allowedDomain()}`} />
              </label>
              <label className="lab">Team password
                <PasswordInput name="password" />
              </label>
              <div><button className="btn primary" type="submit">Sign in</button></div>
              <p className="note">Temporary team password. Google sign-in replaces it soon.</p>
            </form>
          : <p className="banner">Sign-in isn&apos;t set up yet. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and AUTH_SECRET.</p>}
      </main>
      <div className="foot" aria-hidden="true" />
    </>
  );
}
