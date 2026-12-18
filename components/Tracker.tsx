"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Connections from "./Connections";
import RequestForm from "./RequestForm";
import { HoldButton, LiquidHeart, Switch, UserMenu, useFavorites } from "./ui";
import { toCsv } from "@/lib/csv";
import { digestText } from "@/lib/digest";
import { daysWaiting, effectiveInitiatives, similar, submittedTime } from "@/lib/merge";
import { RATINGS, REGIONS, STAGES, type Initiative, type Link, type Rating, type RequestItem, type Stage, type TrackerData } from "@/lib/types";

type View = "overview" | "board" | "connections" | "landscape" | "review" | "digest";
const VIEWS: [View, string][] = [["overview", "Overview"], ["board", "Initiatives"], ["connections", "Connections"], ["landscape", "Landscape"], ["review", "Review"], ["digest", "Digest"]];
const regClass = (r: string) => r.replace("/", "-");

export default function Tracker({ data, signedInAs }: { data: TrackerData; signedInAs?: string }) {
  const router = useRouter();
  const [view, setView] = useState<View>("overview");
  const [openId, setOpenId] = useState<string | null>(null);
  const items = useMemo(() => effectiveInitiatives(data), [data]);
  const pending = useMemo(
    () => data.requests.filter((r) => !data.decisions[r.id]).sort((a, b) => submittedTime(b) - submittedTime(a)),
    [data],
  );

  useEffect(() => {
    const fromHash = () => { const h = location.hash.slice(1) as View; if (VIEWS.some(([v]) => v === h)) setView(h); };
    fromHash(); window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);
  const go = (v: View) => { setView(v); history.replaceState(null, "", `#${v}`); window.scrollTo({ top: 0 }); };

  async function post(url: string, body: unknown, method = "POST") {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: method === "DELETE" ? undefined : JSON.stringify(body) });
    if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "Couldn't save");
    router.refresh();
  }

  const open = items.find((i) => i.id === openId) || null;
  const { favs, toggle: toggleFav } = useFavorites();
  // Pick-lists for adding a request, the same ones the public form uses.
  const lists = useMemo(() => {
    const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return { teams: uniq(data.initiatives.map((i) => i.team)), countries: data.categories.country ?? uniq(data.initiatives.flatMap((i) => i.country.split(/[,;/]/))) };
  }, [data]);

  // The pill behind the selected tab glides to the newly selected one (tap pill glide).
  const tabs = useRef<HTMLElement>(null), pill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const t = tabs.current?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!t || !pill.current) return;
      Object.assign(pill.current.style, { transform: `translate(${t.offsetLeft}px, ${t.offsetTop}px)`, width: `${t.offsetWidth}px`, height: `${t.offsetHeight}px` });
    };
    place(); window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [view, pending.length]);

  return (
    <>
      <header className="top">
        <div className="top-inner">
          <div className="top-row">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="logo" src="/horizontal-lockup-reversed.png" alt="Evidence Action" />
            <span className="crumb">AI initiative tracker</span>
            <div className="who">
              <UserMenu email={signedInAs} links={[{ href: "/", label: "Request form" }]} signOut={!!signedInAs} />
            </div>
          </div>
          <nav className="tabs" role="tablist" aria-label="Sections" ref={tabs}>
            <span className="tab-pill" ref={pill} aria-hidden="true" />
            {VIEWS.map(([v, label]) => (
              <button key={v} className="tab" role="tab" aria-selected={view === v} onClick={() => go(v)}>
                {label}{v === "review" && pending.length > 0 && <span className="badge">{pending.length}</span>}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <div className="foot" aria-hidden="true" />
      <main className="shell">
        <div className="statusbar" role="status">
          <span className={data.brainSource === "live" ? "on" : ""}>{data.brainSource === "live" ? "AI Team Brain: live" : `AI Team Brain: saved copy from ${data.asOf}`}</span>
          <span className={data.storeReady && !data.storeError ? "on" : "off"}>{data.storeError ? "Read only: saved decisions couldn't load, refresh to retry" : data.storeReady ? "Changes are shared with the team" : "Read only: saving not set up"}</span>
        </div>
        {view === "overview" && <Overview items={items} pending={pending.length} go={go} />}
        {view === "board" && <Board items={items} countries={data.categories.country} onOpen={setOpenId} favs={favs} />}
        {view === "connections" && <Connections items={items} onOpen={setOpenId} />}
        {view === "landscape" && <Landscape items={items} onOpen={setOpenId} />}
        {view === "digest" && <Digest data={data} items={items} />}
        {view === "review" && <Review data={data} pending={pending} items={items} post={post} onOpen={setOpenId} lists={lists} me={signedInAs} onAdded={() => router.refresh()} />}
      </main>
      {open && <Drawer item={open} data={data} items={items} onClose={() => setOpenId(null)} onOpen={setOpenId} post={post} fav={favs.has(open.id)} onFav={() => toggleFav(open.id)} />}
    </>
  );
}

function Overview({ items, pending, go }: { items: Initiative[]; pending: number; go: (v: View) => void }) {
  const by = (s: Stage) => items.filter((i) => i.stage === s).length;
  const fams = new Map<string, Set<string>>();
  items.forEach((i) => { if (i.family) { const s = fams.get(i.family) ?? new Set(); s.add(i.region); fams.set(i.family, s); } });
  const cross = [...fams.values()].filter((s) => s.size > 1).length;
  const noOwner = items.filter((i) => i.stage !== "Idea" && !i.owner).length;
  const regions = REGIONS.map((r) => ({ r, n: items.filter((i) => i.region === r).length })).filter((x) => x.n);
  return (
    <>
      <h1>AI work across Evidence Action</h1>
      <p className="lede">{items.length} AI ideas and projects across India, Africa, Global and US/GRS, from the AI Team Brain sheet.</p>
      <h2>Needs attention</h2>
      <div className="grid">
        <button className="stat accent" onClick={() => go("review")}><div className="n">{pending}</div><div className="l">requests are waiting on a decision</div><span className="go">Decide now</span></button>
        <button className="stat" onClick={() => go("connections")}><div className="n">{cross}</div><div className="l">idea families are being built in more than one region</div><span className="go">See who to ask</span></button>
        <button className="stat" onClick={() => go("board")}><div className="n">{noOwner}</div><div className="l">live projects have nobody accountable</div><span className="go">Assign owners</span></button>
      </div>
      <h2>Where things stand</h2>
      <div className="standing">
        <div className="bar" role="img" aria-label={STAGES.map((s) => `${by(s)} ${s.toLowerCase()}`).join(", ")}>
          {STAGES.map((s) => by(s) > 0 && <span key={s} className={`bar-${s.toLowerCase()}`} style={{ flexGrow: by(s) }} title={`${s}: ${by(s)}`} />)}
        </div>
        <ul className="legend">{STAGES.map((s) => <li key={s}><span className={`dot ${s.toLowerCase()}`} /><strong>{by(s)}</strong> {s.toLowerCase()}</li>)}</ul>
        <ul className="legend quiet">{regions.map(({ r, n }) => <li key={r}><span className={`reg ${regClass(r)}`}>{r}</span><strong>{n}</strong></li>)}</ul>
      </div>
    </>
  );
}

// Region and stage lists stay fixed: the app maps the sheet's values onto them (e.g. Asia -> India, Pod -> Piloting).
// Countries come from the Brain's Categories tab, or from the initiatives themselves when it isn't live.
function Board({ items, countries, onOpen, favs }: { items: Initiative[]; countries?: string[]; onOpen: (id: string) => void; favs: Set<string> }) {
  const [q, setQ] = useState(""), [region, setRegion] = useState("all"), [family, setFamily] = useState("all"), [country, setCountry] = useState("all"), [favOnly, setFavOnly] = useState(false);
  const [limit, setLimit] = useState<Record<string, number>>({});
  const families = useMemo(() => [...new Set(items.map((i) => i.family).filter(Boolean))].sort(), [items]);
  const countryList = useMemo(() => countries ?? [...new Set(items.flatMap((i) => i.country.split(/[,;/]/).map((c) => c.trim())).filter(Boolean))].sort(), [countries, items]);
  const shown = items.filter((i) =>
    (!favOnly || favs.has(i.id)) && (region === "all" || i.region === region) && (family === "all" || i.family === family) &&
    (country === "all" || i.country.toLowerCase().includes(country.toLowerCase())) &&
    (!q || `${i.title} ${i.description} ${i.team} ${i.owner ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <h1>Every initiative, by stage</h1>
      <div className="toolbar">
        <input className="input search-x" type="search" placeholder="Search initiatives, teams, owners" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select className="select" value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Region">
          <option value="all">All regions</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select className="select" value={family} onChange={(e) => setFamily(e.target.value)} aria-label="Idea family">
          <option value="all">All idea families</option>{families.map((f) => <option key={f}>{f}</option>)}
        </select>
        <select className="select" value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country">
          <option value="all">All countries</option>{countryList.map((c) => <option key={c}>{c}</option>)}
        </select>
        <Switch checked={favOnly} onChange={setFavOnly}>Favorites only</Switch>
        <span className="count">{shown.length} of {items.length} shown</span>
      </div>
      <div className="board">
        {STAGES.map((s) => {
          const col = shown.filter((i) => i.stage === s), n = limit[s] ?? 25;
          return (
            <section className="col" key={s} aria-label={s}>
              <div className="col-head"><span className={`dot ${s.toLowerCase()}`} />{s}<span className="col-n">{col.length}</span></div>
              {col.slice(0, n).map((i) => (
                <button className="card" key={i.id} onClick={() => onOpen(i.id)}>
                  <h3>{i.title}{favs.has(i.id) && <span className="fav-mark" aria-label="Favorite"> ♥</span>}</h3>
                  <div className="meta">{i.team}{i.owner ? ` · ${i.owner}` : ""}</div>
                  <div className="tags"><span className={`reg ${regClass(i.region)}`}>{i.region}</span>{i.family && <span className="tag">{i.family}</span>}{i.fromRequest && <span className="tag">Request</span>}</div>
                </button>
              ))}
              {col.length > n && <button className="more" onClick={() => setLimit({ ...limit, [s]: n + 25 })}>Show {Math.min(25, col.length - n)} more</button>}
              {!col.length && <p className="note">Nothing here.</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}

function Digest({ data, items }: { data: TrackerData; items: Initiative[] }) {
  const text = useMemo(() => digestText(data, items), [data, items]);
  const [copied, setCopied] = useState(false);
  const copy = async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + toCsv(items)], { type: "text/csv" })); // BOM so Excel reads accents
    a.download = `ai-initiatives-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <>
      <h1>What&apos;s new and waiting</h1>
      <div className="chips">
        <button onClick={copy}>{copied ? "Copied" : "Copy digest"}</button>
        <button onClick={download}>Download board as CSV</button>
      </div>
      <pre className="digest">{text}</pre>
    </>
  );
}

function Landscape({ items, onOpen }: { items: Initiative[]; onOpen: (id: string) => void }) {
  const [crossOnly, setCrossOnly] = useState(false);
  const regions = REGIONS.filter((r) => items.some((i) => i.region === r));
  const fams = [...new Set(items.map((i) => i.family || "No family yet"))].sort();
  const rows = fams.map((f) => ({ f, list: items.filter((i) => (i.family || "No family yet") === f) }))
    .filter((r) => !crossOnly || new Set(r.list.map((i) => i.region)).size > 1)
    .sort((a, b) => b.list.length - a.list.length);
  return (
    <>
      <h1>Where the work is</h1>
      <p className="lede">Idea families down the side, regions across the top. Families with work in several regions are the best places to share or reuse.</p>
      <div className="chips"><Switch checked={crossOnly} onChange={setCrossOnly}>Only families in more than one region</Switch></div>
      <div className="tablewrap"><table className="ls">
        <thead><tr><th>Idea family</th>{regions.map((r) => <th key={r}>{r}</th>)}</tr></thead>
        <tbody>
          {rows.map(({ f, list }) => (
            <tr key={f}>
              <td><div className="fam">{f}</div><div className="meta">{list.length} initiatives</div></td>
              {regions.map((r) => (
                <td key={r} data-label={r}>{list.filter((i) => i.region === r).map((i) => (
                  <button className="chip" key={i.id} onClick={() => onOpen(i.id)}><span className={`dot ${i.stage.toLowerCase()}`} /> {i.title}</button>
                ))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}

function Review({ data, pending, items, post, onOpen, lists, me, onAdded }: { data: TrackerData; pending: RequestItem[]; items: Initiative[]; post: (u: string, b: unknown, m?: string) => Promise<void>; onOpen: (id: string) => void; lists: { teams: string[]; countries: string[] }; me?: string; onAdded: () => void }) {
  const [tab, setTab] = useState<"todo" | "done">("todo"), [adding, setAdding] = useState(false);
  const decided = data.requests.filter((r) => data.decisions[r.id]);
  const list = tab === "todo" ? pending : decided;
  return (
    <>
      <div className="headrow">
        <h1>Requests to review</h1>
        {data.storeReady && <button className="btn primary" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? "Close the form" : "Add a request"}</button>}
      </div>
      <p className="lede">Newest first. Approving one puts it on the board as an idea with an owner and an effort level.</p>
      {adding && (
        <section className="panel addpanel" aria-label="Add a request">
          <h2>Add a request</h2>
          <p className="note">For requests that came in by Slack, email or a meeting. Put in the requester&apos;s email so the record shows who asked.</p>
          <RequestForm teams={lists.teams} countries={lists.countries} email={me} domain={me?.split("@")[1] ?? "evidenceaction.org"} canSave={data.storeReady} onBehalf onSent={() => { setTab("todo"); onAdded(); }} />
        </section>
      )}
      {data.requestsSource === "none" && <p className="banner">No requests are being stored yet. Add DATABASE_URL and run npm run db:setup so the site's request form can save requests.</p>}
      {data.storeError && <p className="banner">Saved decisions couldn&apos;t be loaded, so every request looks pending and saving is off to avoid overwriting past decisions. Refresh to try again.</p>}
      {!data.storeReady && !data.storeError && data.requestsSource !== "none" && <p className="banner">Saving isn&apos;t set up yet, so decisions can&apos;t be recorded. Add a Postgres database in Vercel to turn this on.</p>}
      <div className="chips">
        <button aria-pressed={tab === "todo"} onClick={() => setTab("todo")}>To decide ({pending.length})</button>
        <button aria-pressed={tab === "done"} onClick={() => setTab("done")}>Decided ({decided.length})</button>
      </div>
      {list.length ? list.map((r) => <ReqCard key={r.id} r={r} data={data} items={items} post={post} onOpen={onOpen} />)
        : <p className="empty">{tab === "todo" ? "All caught up." : "Nothing decided yet."}</p>}
    </>
  );
}

function ReqCard({ r, data, items, post, onOpen }: { r: RequestItem; data: TrackerData; items: Initiative[]; post: (u: string, b: unknown, m?: string) => Promise<void>; onOpen: (id: string) => void }) {
  const dec = data.decisions[r.id];
  const [owner, setOwner] = useState(""), [effort, setEffort] = useState<Rating | "">(""), [note, setNote] = useState("");
  const [busy, setBusy] = useState(""), [err, setErr] = useState(""); // busy: the action in flight, "" when idle
  const days = daysWaiting(r), dups = useMemo(() => similar(r, items, 3), [r, items]);
  const act = async (status: string) => {
    setBusy(status); setErr("");
    try { await post("/api/decisions", { requestId: r.id, status, owner, effort, note }); } catch (e) { setErr((e as Error).message); }
    setBusy("");
  };
  const undo = async () => { setBusy("undo"); try { await post(`/api/decisions?id=${encodeURIComponent(r.id)}`, null, "DELETE"); } catch (e) { setErr((e as Error).message); } setBusy(""); };
  return (
    <article className="req">
      <div className="req-top">
        <h3>{r.title}</h3>
        {!dec && days !== null && <span className={`wait ${days >= 7 ? "late" : days >= 4 ? "warn" : ""}`}>{days === 0 ? "New today" : days >= 7 ? `Overdue: waiting ${days} days` : `Waiting ${days} day${days === 1 ? "" : "s"}`}</span>}
        <span className={`reg ${regClass(r.region)}`}>{r.region}</span>
      </div>
      <p className="meta">{r.team}{r.name ? ` · ${r.name}` : ""}{r.neededBy ? ` · needed by ${r.neededBy}` : ""}</p>
      <p className="quote">“{r.body}”</p>
      <p className="meta">
        {[r.hours && `Saves ${r.hours.toLowerCase()} a month`, r.reach, r.country, r.sensitive === "Yes" && "Uses personal or health data"].filter(Boolean).join(" · ")}
        {r.fileName && <> · <a href={`/api/requests/${r.id}/file`}>{r.fileName}</a></>}
      </p>
      {dups.length > 0 && (
        <div className="note">Similar work: {dups.map((d, k) => <span key={d.item.id}>{k > 0 && ", "}<button className="more" onClick={() => onOpen(d.item.id)}>{d.item.title}</button></span>)}</div>
      )}
      {dec ? (
        <div className="decide">
          <span><strong>{dec.status === "approved" ? `Approved, owner ${dec.owner}` : dec.status === "rejected" ? "Rejected" : "On hold"}</strong>{dec.note ? ` · ${dec.note}` : ""}</span>
          <button className="btn" onClick={undo} disabled={!!busy || !data.storeReady}>Undo</button>
        </div>
      ) : (
        <div className="decide">
          <label className="lab">Owner<input className="input" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Who will own it" /></label>
          <div className="lab">Effort<div className="seg" role="group" aria-label="Effort">{RATINGS.map((x) => <button key={x} aria-pressed={effort === x} onClick={() => setEffort(x)}>{x}</button>)}</div></div>
          <label className="lab" style={{ flex: "1 1 200px" }}>Note<input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason, or why it's on hold" /></label>
          <div className="actions">
            <button className="btn primary prog" data-state={busy === "approved" ? "busy" : "idle"} disabled={!!busy || !data.storeReady || !owner.trim() || !effort} onClick={() => act("approved")}>{busy === "approved" ? "Approving" : "Approve"}</button>
            <HoldButton disabled={!!busy || !data.storeReady} onConfirm={() => act("rejected")}>Hold to reject</HoldButton>
            <button className="btn" disabled={!!busy || !data.storeReady} onClick={() => act("hold")}>Put on hold</button>
          </div>
          {(!owner.trim() || !effort) && <span className="note">Pick an owner and effort to approve.</span>}
          {err && <span className="err" role="status">{err}</span>}
        </div>
      )}
    </article>
  );
}

function Drawer({ item, data, items, onClose, onOpen, post, fav, onFav }: { item: Initiative; data: TrackerData; items: Initiative[]; onClose: () => void; onOpen: (id: string) => void; post: (u: string, b: unknown) => Promise<void>; fav: boolean; onFav: () => void }) {
  const [err, setErr] = useState("");
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  // Clicking the selected option again resets it to the Brain's value.
  const toggle = (field: "stage" | "impact" | "effort", value: string) =>
    edit(item[field] === value ? { clear: [field] } : { [field]: value });
  const edit = async (patch: Record<string, unknown>) => { setErr(""); try { await post("/api/edits", { initiativeId: item.id, ...patch }); } catch (e) { setErr((e as Error).message); } };
  const related = useMemo(() => similar(item, items.filter((i) => i.id !== item.id), 5), [item, items]);
  const sameFamily = item.family ? items.filter((i) => i.family === item.family && i.id !== item.id).slice(0, 6) : [];
  // Hand-set sources win over the Brain's. Only https links are ever shown as links.
  const links: Link[] = (item.links ?? item.sources.flatMap((s) => data.sources[s] ?? [])).filter((s) => /^https:\/\//.test(s.url))
    .map((s) => ({ title: s.title, url: s.url }));
  const fresh = () => ({ title: item.title, description: item.description, owner: item.owner ?? "", links: links.length ? links : [{ title: "", url: "" }] });
  const [editing, setEditing] = useState(false), [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(fresh);
  useEffect(() => { setEditing(false); setDraft(fresh()); }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const setLink = (n: number, patch: Partial<Link>) => setDraft({ ...draft, links: draft.links.map((l, i) => (i === n ? { ...l, ...patch } : l)) });
  const saveDetails = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true); setErr("");
    const typed = draft.links.filter((l) => l.url.trim() || l.title.trim());
    // Send sources only when they changed, so untouched items keep following the Brain.
    const changed = JSON.stringify(typed) !== JSON.stringify(links);
    try { await post("/api/edits", { initiativeId: item.id, title: draft.title, description: draft.description, owner: draft.owner, ...(changed ? { links: typed } : {}) }); setEditing(false); }
    catch (x) { setErr((x as Error).message); }
    setSaving(false);
  };
  return (
    <div className="drawer-layer">
      <div className="overlay" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={item.title}>
        <div className="drawer-head"><span className="eyebrow"><span className="mono">{item.id}</span>, {item.stage.toLowerCase()}</span><span className="drawer-actions"><LiquidHeart on={fav} onChange={onFav} label={fav ? "Remove from favorites" : "Add to favorites"} /><button className="close" onClick={onClose}>Close</button></span></div>
        {editing ? (
          <form className="editform" onSubmit={saveDetails}>
            <label className="lab">Title<input className="input" required minLength={3} maxLength={150} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
            <label className="lab">Description<textarea className="input" rows={5} maxLength={2000} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
            <label className="lab">Owner<input className="input" maxLength={120} value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} placeholder="Who is accountable" /></label>
            <fieldset className="links-edit">
              <legend className="lab">Sources</legend>
              {draft.links.map((l, n) => (
                <div className="link-row" key={n}>
                  <input className="input" aria-label={`Source ${n + 1} name`} maxLength={150} value={l.title} onChange={(e) => setLink(n, { title: e.target.value })} placeholder="Name, e.g. Pilot notes" />
                  <input className="input" aria-label={`Source ${n + 1} link`} type="url" maxLength={500} value={l.url} onChange={(e) => setLink(n, { url: e.target.value })} placeholder="https://" />
                  <button className="btn" type="button" aria-label={`Remove source ${n + 1}`} onClick={() => setDraft({ ...draft, links: draft.links.filter((_, i) => i !== n) })}>Remove</button>
                </div>
              ))}
              {draft.links.length < 10 && <button className="btn" type="button" onClick={() => setDraft({ ...draft, links: [...draft.links, { title: "", url: "" }] })}>Add a source</button>}
            </fieldset>
            <p className="note">Leave a field empty, or remove every source, to go back to the original.</p>
            <div className="actions">
              <button className="btn primary prog" type="submit" data-state={saving ? "busy" : "idle"} disabled={saving}>{saving ? "Saving" : "Save changes"}</button>
              <button className="btn" type="button" onClick={() => setEditing(false)} disabled={saving}>Cancel</button>
            </div>
          </form>
        ) : (
          <>
            <h2>{item.title}</h2>
            <div className="tags"><span className={`reg ${regClass(item.region)}`}>{item.region}</span>{item.family && <span className="tag">{item.family}</span>}{item.aiType && <span className="tag">{item.aiType}</span>}</div>
            <p>{item.description}</p>
            {data.storeReady && <p><button className="btn" onClick={() => setEditing(true)}>Edit details and sources</button></p>}
          </>
        )}
        <dl className="kv">
          <dt>Team</dt><dd>{item.team}</dd>
          <dt>Owner</dt><dd>{item.owner || <strong className="urgent">Nobody owns this yet</strong>}</dd>
          {item.country && <><dt>Country</dt><dd>{item.country}</dd></>}
          {item.scoping && <><dt>Scoping</dt><dd>{item.scoping}</dd></>}
          {item.programType && <><dt>Program or internal</dt><dd>{item.programType}</dd></>}
        </dl>
        <div className="lab">Stage</div>
        <div className="seg" role="group" aria-label="Stage">{STAGES.map((s) => <button key={s} aria-pressed={item.stage === s} disabled={!data.storeReady} onClick={() => toggle("stage", s)}>{s}</button>)}</div>
        <div className="rate">
          <div><div className="lab">Impact</div><div className="seg" role="group" aria-label="Impact">{RATINGS.map((x) => <button key={x} aria-pressed={item.impact === x} disabled={!data.storeReady} onClick={() => toggle("impact", x)}>{x}</button>)}</div></div>
          <div><div className="lab">Effort</div><div className="seg" role="group" aria-label="Effort">{RATINGS.map((x) => <button key={x} aria-pressed={item.effort === x} disabled={!data.storeReady} onClick={() => toggle("effort", x)}>{x}</button>)}</div></div>
        </div>
        {!data.storeReady && !data.storeError && <p className="note">Editing turns on once a database is connected.</p>}
        {data.storeReady && <p className="note">Click the selected option again to go back to the AI Team Brain&apos;s value.</p>}
        {err && <p className="err" role="status">{err}</p>}
        {links.length > 0 && <><h2 className="sub">Sources</h2>{links.map((s) => <a key={s.url} className="rel" href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>)}</>}
        {related.length > 0 && <><h2 className="sub">Similar work</h2>{related.map((r) => <button key={r.item.id} className="rel" onClick={() => onOpen(r.item.id)}>{r.item.title}<span className="meta">{r.item.team}, {r.item.stage.toLowerCase()}{r.item.owner ? `. Ask ${r.item.owner}` : ""}</span></button>)}</>}
        {sameFamily.length > 0 && <><h2 className="sub">Also in {item.family}</h2>{sameFamily.map((r) => <button key={r.id} className="rel" onClick={() => onOpen(r.id)}>{r.title} <span className="meta">· {r.region}</span></button>)}</>}
      </aside>
    </div>
  );
}
