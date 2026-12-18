"use client";

import { useMemo, useState } from "react";
import type { Initiative } from "@/lib/types";

// Teams around a circle; a line joins two teams that work in the same idea families, thicker for more shared families.
// Picking a team lists who to ask on each connected team, with their projects in those families.

const W = 1000, H = 660, CX = W / 2, CY = H / 2, R = 230;
type Team = { name: string; items: Initiative[]; families: Set<string>; region: string };
type Link = { a: number; b: number; shared: string[] };

const short = (s: string, n = 30) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export default function Connections({ items, onOpen }: { items: Initiative[]; onOpen: (id: string) => void }) {
  const teams = useMemo<Team[]>(() => {
    const by = new Map<string, Initiative[]>();
    items.forEach((i) => { if (i.team && i.team !== "Team not given") by.set(i.team, [...(by.get(i.team) ?? []), i]); });
    const region = (list: Initiative[]) => { const c = new Map<string, number>(); list.forEach((i) => c.set(i.region, (c.get(i.region) ?? 0) + 1)); return [...c].sort((x, y) => y[1] - x[1])[0][0]; };
    // Ordered by main region, then size, so a region's teams sit together on the circle.
    return [...by].map(([name, list]) => ({ name, items: list, families: new Set(list.map((i) => i.family).filter(Boolean)), region: region(list) }))
      .sort((x, y) => x.region.localeCompare(y.region) || y.items.length - x.items.length);
  }, [items]);

  const links = useMemo<Link[]>(() => {
    const out: Link[] = [];
    teams.forEach((t, a) => teams.slice(a + 1).forEach((u, k) => {
      const shared = [...t.families].filter((f) => u.families.has(f)).sort();
      if (shared.length) out.push({ a, b: a + 1 + k, shared });
    }));
    return out;
  }, [teams]);

  const [min, setMin] = useState(2);
  const busiest = useMemo(() => {
    const deg = teams.map((_, i) => links.filter((l) => l.a === i || l.b === i).length);
    return deg.indexOf(Math.max(...deg, 0));
  }, [teams, links]);
  const [picked, setPicked] = useState<number | null>(null), [hover, setHover] = useState<number | null>(null);
  const sel = picked ?? (teams.length ? busiest : null), focus = hover ?? sel;

  if (!teams.length) return <p className="empty">No teams to connect yet.</p>;

  const pos = teams.map((_, i) => { const a = (i / teams.length) * Math.PI * 2 - Math.PI / 2; return { x: CX + R * Math.cos(a), y: CY + R * Math.sin(a), a }; });
  const shown = links.filter((l) => l.shared.length >= min);
  const near = new Set(shown.filter((l) => l.a === focus || l.b === focus).flatMap((l) => [l.a, l.b]));
  const curve = (l: Link) => {
    const p = pos[l.a], q = pos[l.b], mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    return `M${p.x},${p.y} Q${CX + (mx - CX) * 0.3},${CY + (my - CY) * 0.3} ${q.x},${q.y}`;
  };
  const selTeam = sel !== null ? teams[sel] : null;
  const contacts = sel === null ? [] : links
    .filter((l) => (l.a === sel || l.b === sel))
    .map((l) => ({ team: teams[l.a === sel ? l.b : l.a], idx: l.a === sel ? l.b : l.a, shared: l.shared }))
    .sort((x, y) => y.shared.length - x.shared.length || x.team.name.localeCompare(y.team.name));

  return (
    <>
      <h1>How the work connects</h1>
      <p className="lede">Teams joined by a line are working on the same kinds of problem. Pick a team to see who else has built something similar, and who to ask how they did it.</p>
      <div className="toolbar">
        <label className="lab inline">Team
          <select className="select" value={sel ?? ""} onChange={(e) => setPicked(Number(e.target.value))}>
            {teams.map((t, i) => <option key={t.name} value={i}>{t.name}</option>)}
          </select>
        </label>
        <div className="lab inline">Show links with at least
          <div className="seg" role="group" aria-label="Shared idea families">
            {[1, 2, 3].map((n) => <button key={n} aria-pressed={min === n} onClick={() => setMin(n)}>{n === 3 ? "3+" : n} shared</button>)}
          </div>
        </div>
      </div>
      <div className="connect">
        <figure className="graph">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Network of ${teams.length} teams linked by shared idea families. The list beside it has the same information.`}>
            <g className="links">
              {shown.map((l) => {
                const on = focus !== null && (l.a === focus || l.b === focus);
                return <path key={`${l.a}-${l.b}`} d={curve(l)} className={on ? "on" : focus !== null ? "off" : ""} strokeWidth={0.75 + l.shared.length * 0.9}>
                  <title>{`${teams[l.a].name} and ${teams[l.b].name}: ${l.shared.length} shared (${l.shared.join(", ")})`}</title>
                </path>;
              })}
            </g>
            {teams.map((t, i) => {
              const p = pos[i], right = Math.cos(p.a) >= 0, lx = CX + (R + 16) * Math.cos(p.a), ly = CY + (R + 16) * Math.sin(p.a);
              const state = i === sel ? "sel" : focus === null || i === focus || near.has(i) ? "" : "dim";
              const choose = () => setPicked(i);
              return (
                <g key={t.name} className={`node ${state}`} role="button" tabIndex={0} aria-pressed={i === sel}
                  aria-label={`${t.name}, ${t.items.length} projects`}
                  onClick={choose} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } }}
                  onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
                  <circle cx={p.x} cy={p.y} r={18} className="hit" />
                  <circle cx={p.x} cy={p.y} r={4 + Math.sqrt(t.items.length) * 1.6} className="dotm" />
                  <text x={lx} y={ly} dy="0.35em" textAnchor={right ? "start" : "end"}>{short(t.name)}</text>
                  <title>{`${t.name}: ${t.items.length} projects in ${t.families.size} idea families`}</title>
                </g>
              );
            })}
          </svg>
          <figcaption className="note">Dot size: number of projects. Line thickness: number of idea families both teams work in.</figcaption>
        </figure>

        {selTeam && (
          <aside className="contacts" aria-live="polite">
            <h2>{selTeam.name}</h2>
            <p className="meta">{selTeam.items.length} projects in {selTeam.families.size} idea families. {contacts.length ? `${contacts.length} teams work on similar things.` : "No other team works in the same idea families yet."}</p>
            {contacts.map((c) => {
              const theirs = c.team.items.filter((i) => c.shared.includes(i.family)).sort((x, y) => (y.stage === "Deployed" ? 1 : 0) - (x.stage === "Deployed" ? 1 : 0));
              const owners = [...new Set(theirs.map((i) => i.owner).filter(Boolean))];
              return (
                <section key={c.team.name} className="contact">
                  <div className="contact-head">
                    <button className="linkish" onClick={() => setPicked(c.idx)}>{c.team.name}</button>
                    <span className="count">{c.shared.length} shared</span>
                  </div>
                  <p className="meta">{c.shared.join(", ")}</p>
                  <p className="ask">{owners.length ? <>Ask <strong>{owners.slice(0, 3).join(", ")}</strong>{owners.length > 3 ? ` and ${owners.length - 3} more` : ""}</> : "No owner named yet. Ask the team lead."}</p>
                  <ul>
                    {theirs.slice(0, 3).map((i) => <li key={i.id}><button className="linkish" onClick={() => onOpen(i.id)}>{i.title}</button> <span className="meta">{i.stage.toLowerCase()}</span></li>)}
                    {theirs.length > 3 && <li className="meta">and {theirs.length - 3} more</li>}
                  </ul>
                </section>
              );
            })}
          </aside>
        )}
      </div>
    </>
  );
}
