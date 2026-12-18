import type { Initiative, RequestItem, TrackerData } from "./types";

/** Brain initiatives with the team's edits applied, plus approved requests as new ideas. */
export function effectiveInitiatives(d: TrackerData): Initiative[] {
  const base = d.initiatives.map((i) => {
    const e = d.edits[i.id];
    return e ? { ...i, stage: e.stage ?? i.stage, owner: e.owner ?? i.owner, title: e.title ?? i.title, description: e.description ?? i.description, links: e.links ?? i.links, impact: e.impact ?? i.impact, effort: e.effort ?? i.effort } : i;
  });
  const fromRequests: Initiative[] = d.requests
    .filter((r) => d.decisions[r.id]?.status === "approved")
    .map((r) => {
      const dec = d.decisions[r.id], e = d.edits[r.id];
      return {
        id: r.id, title: e?.title ?? r.title, description: e?.description ?? r.body, region: r.region, team: r.team || "Team not given",
        stage: e?.stage ?? "Idea", family: "", scoping: "", country: r.country, programType: "", aiType: "",
        sources: [], links: e?.links, owner: e?.owner ?? dec.owner, effort: e?.effort ?? (dec.effort || undefined), impact: e?.impact, fromRequest: r.id,
      };
    });
  return base.concat(fromRequests);
}

export function submittedTime(r: RequestItem): number {
  const t = Date.parse(r.submitted.replace(" ", "T"));
  return isNaN(t) ? (isNaN(Date.parse(r.submitted)) ? 0 : Date.parse(r.submitted)) : t;
}

export function daysWaiting(r: RequestItem): number | null {
  const t = submittedTime(r);
  return t ? Math.max(0, Math.floor((Date.now() - t) / 864e5)) : null;
}

const STOP = new Set("the a an and or of to for in on with by from at as is are be into via its it this that their across so who can now also using use used based tool tools ai claude data team new each per all more than not has have was will which other just about built build pilot staff".split(" "));
const tokens = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)));

/** Rough similarity (Jaccard on words) for duplicate hints and related work. */
export function similar<T extends { title: string; description?: string; body?: string }>(a: T, list: Initiative[], n = 3) {
  const ta = tokens(`${a.title} ${a.title} ${a.description ?? a.body ?? ""}`);
  return list
    .map((i) => {
      const tb = tokens(`${i.title} ${i.title} ${i.description}`);
      let inter = 0; ta.forEach((w) => { if (tb.has(w)) inter++; });
      return { item: i, score: inter / (ta.size + tb.size - inter || 1) };
    })
    .filter((x) => x.score >= 0.12 && x.item.title !== a.title)
    .sort((x, y) => y.score - x.score)
    .slice(0, n);
}
