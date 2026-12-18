"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { MyRequest } from "@/lib/requestForm";
import { UserMenu } from "./ui";
import { REGIONS } from "@/lib/types";

const STATUS: Record<MyRequest["status"], string> = { pending: "Waiting for review", approved: "Approved", rejected: "Not taken forward", hold: "On hold" };
const EMPTY = { title: "", body: "", name: "", team: "", region: "", country: "", neededBy: "", hours: "", reach: "", sensitive: "" };

const HOURS = ["Under 5 hours", "5 to 20 hours", "20 to 50 hours", "More than 50 hours"];
const REACH = ["Under 50 people", "50 to 500 people", "500 to 5,000 people", "More than 5,000 people"];

export default function RequestPage({ teams, countries, email, mine, canSave, isTeam, signOut }: { teams: string[]; countries: string[]; email: string; mine: MyRequest[]; canSave: boolean; isTeam: boolean; signOut: boolean }) {
  const router = useRouter();
  const [f, setF] = useState(EMPTY), [file, setFile] = useState<File | null>(null), [otherTeam, setOtherTeam] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sent, setSent] = useState(false);
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setSent(false); };

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const body = new FormData();
    Object.entries(f).forEach(([k, v]) => body.append(k, k === "team" && v === "Other" ? otherTeam.trim() : v)); // "Other" sends the team they typed
    if (file) body.append("file", file);
    const res = await fetch("/api/requests", { method: "POST", body });
    setBusy(false);
    if (!res.ok) return setErr(((await res.json().catch(() => ({}))) as { error?: string }).error || "Couldn't send the request");
    setF(EMPTY); setOtherTeam(""); setFile(null); (document.getElementById("example-file") as HTMLInputElement | null)?.form?.reset(); setSent(true); router.refresh();
  }

  return (
    <>
      <header className="top"><div className="top-inner"><div className="top-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/horizontal-lockup.png" alt="Evidence Action" />
        <span className="crumb">AI initiative tracker</span>
        <div className="who">
          <UserMenu email={signOut ? email : undefined} links={isTeam ? [{ href: "/team", label: "Team view" }] : []} signOut={signOut} />
        </div>
      </div></div></header>
      <main className="shell">
        <p className="eyebrow">Request an AI project</p>
        <h1>Tell us what you <strong>need</strong></h1>
        <p className="lede">Describe the problem and who it helps. The AI team reads every request and replies here with a decision.</p>
        {!canSave && <p className="banner">Sending requests isn&apos;t set up yet. Ask the AI team to connect the database.</p>}

        <form className="req reqform" onSubmit={submit}>
          <div className="formgrid">
            <label className="lab wide">Request title<input className="input" required minLength={3} maxLength={150} value={f.title} onChange={set("title")} placeholder="For example: Summarize weekly meeting notes" /></label>
            <label className="lab wide">What do you need and why?<textarea className="input" required minLength={10} maxLength={2000} rows={4} value={f.body} onChange={set("body")} /></label>
            <label className="lab">Your name<input className="input" maxLength={120} value={f.name} onChange={set("name")} /></label>
            <label className="lab">Your team<select className="select" value={f.team} onChange={set("team")}><option value="">Choose one</option>{teams.map((t) => <option key={t}>{t}</option>)}<option>Other</option></select></label>
            {f.team === "Other" && <label className="lab">Type your team<input className="input" required maxLength={120} value={otherTeam} onChange={(e) => { setOtherTeam(e.target.value); setSent(false); }} placeholder="Your team's name" autoFocus /></label>}
            <label className="lab">Region<select className="select" required value={f.region} onChange={set("region")}><option value="">Choose one</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label className="lab">Country<select className="select" value={f.country} onChange={set("country")}><option value="">Not country specific</option>{countries.map((c) => <option key={c}>{c}</option>)}<option>Several countries</option></select></label>
            <label className="lab">Needed by<input className="input" type="date" value={f.neededBy} onChange={set("neededBy")} /></label>
            <label className="lab">Time it would save each month<select className="select" value={f.hours} onChange={set("hours")}><option value="">Not sure</option>{HOURS.map((h) => <option key={h}>{h}</option>)}</select></label>
            <label className="lab">People it would reach<select className="select" value={f.reach} onChange={set("reach")}><option value="">Not sure</option>{REACH.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label className="lab">Uses personal or health data?<select className="select" value={f.sensitive} onChange={set("sensitive")}><option value="">Not sure</option><option>No</option><option>Yes</option></select></label>
            <label className="lab wide">Example file (optional, PDF or Word .docx, up to 4 MB)<input id="example-file" className="input" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setSent(false); }} /></label>
          </div>
          <div className="decide">
            <button className="btn primary prog" type="submit" data-state={busy ? "busy" : sent ? "done" : "idle"} disabled={busy || !canSave}>{busy ? "Sending" : sent ? "Sent ✓" : "Send request"}</button>
            {sent && <span className="note" role="status">Sent. It appears below.</span>}
            {err && <span className="err" role="alert">{err}</span>}
          </div>
        </form>

        <h2>Your requests</h2>
        {mine.length ? mine.map((r) => (
          <article className="req" key={r.id}>
            <div className="req-top"><h3>{r.title}</h3><span className={`wait ${r.status === "approved" ? "ok" : r.status === "rejected" ? "late" : r.status === "hold" ? "warn" : ""}`}>{STATUS[r.status]}</span></div>
            <p className="meta">{r.fileName && <><a href={`/api/requests/${r.id}/file`}>{r.fileName}</a> · </>}Sent {new Date(r.submitted).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
            {r.note && <p><strong>Note from the AI team:</strong> {r.note}</p>}
          </article>
        )) : <p className="empty">You haven&apos;t sent a request yet.</p>}
      </main>
      <div className="foot" aria-hidden="true" />
    </>
  );
}
