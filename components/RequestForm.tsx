"use client";

import { useState } from "react";
import { REGIONS } from "@/lib/types";

const EMPTY = { email: "", title: "", body: "", name: "", team: "", region: "", country: "", neededBy: "", hours: "", reach: "", sensitive: "" };
const HOURS = ["Under 5 hours", "5 to 20 hours", "20 to 50 hours", "More than 50 hours"];
const REACH = ["Under 50 people", "50 to 500 people", "500 to 5,000 people", "More than 5,000 people"];

/**
 * The request form, used on the public page and by the AI team.
 * `email`: the signed-in person. Without it, a work email is required.
 * `onBehalf`: the AI team logging someone else's request; the requester's email is optional and defaults to theirs.
 */
export default function RequestForm({ teams, countries, email, domain, canSave, onBehalf, onSent }: {
  teams: string[]; countries: string[]; email?: string; domain: string; canSave: boolean; onBehalf?: boolean; onSent?: () => void;
}) {
  const [f, setF] = useState(EMPTY), [file, setFile] = useState<File | null>(null), [otherTeam, setOtherTeam] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sent, setSent] = useState(false);
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setSent(false); };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const form = e.currentTarget, body = new FormData();
    Object.entries(f).forEach(([k, v]) => body.append(k, k === "team" && v === "Other" ? otherTeam.trim() : v)); // "Other" sends the team they typed
    if (file) body.append("file", file);
    const res = await fetch("/api/requests", { method: "POST", body });
    setBusy(false);
    if (!res.ok) return setErr(((await res.json().catch(() => ({}))) as { error?: string }).error || "The request didn't send. Try again.");
    setF({ ...EMPTY, email: onBehalf ? "" : f.email }); setOtherTeam(""); setFile(null); form.reset(); setSent(true); onSent?.();
  }

  return (
    <form className="reqform" onSubmit={submit}>
      <div className="formgrid">
        {onBehalf
          ? <label className="lab wide">Requester&apos;s work email<input className="input" type="email" maxLength={200} value={f.email} onChange={set("email")} placeholder={`Leave empty to use ${email ?? "yours"}`} /></label>
          : email
          ? <p className="wide note">Sending as {email}</p>
          : <label className="lab wide">Your work email<input className="input" type="email" required autoComplete="email" maxLength={200} value={f.email} onChange={set("email")} placeholder={`you@${domain}`} /></label>}
        <label className="lab wide">Request title<input className="input" required minLength={3} maxLength={150} value={f.title} onChange={set("title")} placeholder="For example: Summarize weekly meeting notes" /></label>
        <label className="lab wide">What do you need and why?<textarea className="input" required minLength={10} maxLength={2000} rows={4} value={f.body} onChange={set("body")} /></label>
        <label className="lab">{onBehalf ? "Requester's name" : "Your name"}<input className="input" maxLength={120} value={f.name} onChange={set("name")} /></label>
        <label className="lab">Team<select className="select" value={f.team} onChange={set("team")}><option value="">Choose one</option>{teams.map((t) => <option key={t}>{t}</option>)}<option>Other</option></select></label>
        {f.team === "Other" && <label className="lab">Type the team<input className="input" required maxLength={120} value={otherTeam} onChange={(e) => { setOtherTeam(e.target.value); setSent(false); }} placeholder="Team name" autoFocus /></label>}
        <label className="lab">Region<select className="select" required value={f.region} onChange={set("region")}><option value="">Choose one</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label className="lab">Country<select className="select" value={f.country} onChange={set("country")}><option value="">Not country specific</option>{countries.map((c) => <option key={c}>{c}</option>)}<option>Several countries</option></select></label>
        <label className="lab">Needed by<input className="input" type="date" value={f.neededBy} onChange={set("neededBy")} /></label>
        <label className="lab">Time it would save each month<select className="select" value={f.hours} onChange={set("hours")}><option value="">Not sure</option>{HOURS.map((h) => <option key={h}>{h}</option>)}</select></label>
        <label className="lab">People it would reach<select className="select" value={f.reach} onChange={set("reach")}><option value="">Not sure</option>{REACH.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label className="lab">Uses personal or health data?<select className="select" value={f.sensitive} onChange={set("sensitive")}><option value="">Not sure</option><option>No</option><option>Yes</option></select></label>
        <label className="lab wide">Example file (optional, PDF or Word .docx, up to 4 MB)<input className="input" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setSent(false); }} /></label>
      </div>
      <div className="formfoot">
        <button className="btn primary prog" type="submit" data-state={busy ? "busy" : sent ? "done" : "idle"} disabled={busy || !canSave}>{busy ? "Sending" : sent ? "Sent ✓" : onBehalf ? "Add request" : "Send request"}</button>
        {sent && <span className="note" role="status">{onBehalf ? "Added. It's at the top of the review queue." : "Sent. The AI team will reply to your work email."}</span>}
        {err && <span className="err" role="alert">{err}</span>}
      </div>
    </form>
  );
}
