import { NextResponse } from "next/server";
import { clean, teamGuard } from "@/lib/guard";
import { saveEdit } from "@/lib/store";
import { RATINGS, STAGES, type Link, type Rating, type Stage } from "@/lib/types";

const TEXT = { owner: 120, title: 150, description: 2000 } as const;

export async function POST(req: Request) {
  const guard = await teamGuard(req); if (guard instanceof NextResponse) return guard;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const initiativeId = clean(b.initiativeId, 30);
  if (!/^[A-Za-z]+-[A-Za-z0-9]{1,13}$/.test(initiativeId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const pick = <T extends string>(v: unknown, list: readonly T[]) => (list.includes(clean(v, 10) as T) ? (clean(v, 10) as T) : undefined);
  const clear: string[] = (Array.isArray(b.clear) ? b.clear : []).filter((k): k is string => k === "stage" || k === "impact" || k === "effort");
  // Text fields: a value replaces the original, an empty value goes back to it.
  const text: { owner?: string; title?: string; description?: string } = {};
  for (const k of Object.keys(TEXT) as (keyof typeof TEXT)[]) {
    if (typeof b[k] !== "string") continue;
    const v = clean(b[k], TEXT[k]);
    if (v) text[k] = v; else clear.push(k);
  }
  if (text.title !== undefined && text.title.length < 3) return NextResponse.json({ error: "The title needs at least 3 characters." }, { status: 400 });
  // Sources: up to 10 web links. An empty list goes back to the original sources.
  let links: Link[] | undefined;
  if (Array.isArray(b.links)) {
    if (b.links.length > 10) return NextResponse.json({ error: "Add at most 10 sources." }, { status: 400 });
    links = [];
    for (const l of b.links as Record<string, unknown>[]) {
      const url = clean(l?.url, 500), title = clean(l?.title, 150);
      if (!url && !title) continue;
      let ok = false; try { ok = new URL(url).protocol === "https:"; } catch { /* not a URL */ }
      if (!ok) return NextResponse.json({ error: "Each source needs a link that starts with https://" }, { status: 400 });
      links.push({ title: title || new URL(url).hostname, url });
    }
    if (!links.length) { links = undefined; clear.push("links"); }
  }
  await saveEdit({
    initiativeId, stage: pick<Stage>(b.stage, STAGES), impact: pick<Rating>(b.impact, RATINGS), effort: pick<Rating>(b.effort, RATINGS),
    ...text, links, updatedBy: guard.user,
  }, clear);
  return NextResponse.json({ ok: true });
}
