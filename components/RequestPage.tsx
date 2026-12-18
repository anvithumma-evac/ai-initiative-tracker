"use client";

import RequestForm from "./RequestForm";
import { UserMenu } from "./ui";

// Open to anyone. `email` is set when someone is signed in; everyone else types their work email.
export default function RequestPage({ teams, countries, email, domain, canSave, isTeam }: { teams: string[]; countries: string[]; email?: string; domain: string; canSave: boolean; isTeam: boolean }) {
  return (
    <>
      <header className="top"><div className="top-inner"><div className="top-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/horizontal-lockup-reversed.png" alt="Evidence Action" />
        <span className="crumb">AI initiative tracker</span>
        <div className="who">
          {email
            ? <UserMenu email={email} links={isTeam ? [{ href: "/team", label: "Team view" }] : []} signOut />
            : <a className="close" href="/team">AI team sign in</a>}
        </div>
      </div></div></header>
      <div className="foot" aria-hidden="true" />
      <main className="shell split">
        <section className="intro">
          <h1>Ask the AI team for help</h1>
          <p className="lede">Spending hours on something a tool could do? Tell us the problem and who it would help.</p>
          <ol className="steps">
            <li><strong>You send a request</strong>It takes about two minutes. Attach an example if you have one.</li>
            <li><strong>The AI team reviews it</strong>We check it against work already underway, so nobody builds the same thing twice.</li>
            <li><strong>You hear back by email</strong>Approved, on hold or not taken forward, always with a reason.</li>
          </ol>
          {!canSave && <p className="banner">Requests can&apos;t be sent right now: the database isn&apos;t connected. Tell the AI team.</p>}
        </section>
        <section className="panel">
          <RequestForm teams={teams} countries={countries} email={email} domain={domain} canSave={canSave} />
        </section>
      </main>
    </>
  );
}
