import "server-only";
import snapshot from "@/data/brain.json";
import extra from "@/data/extra.json";
import { brainFromRows, categoriesFromRows, sourcesFromRows } from "./parse";
import { demoRequests } from "./demo";
import { readSheet, sheetsConfigured } from "./sheets";
import { loadRequests, loadState, storeReady } from "./store";
import type { Initiative, Source, TrackerData } from "./types";

// One place that assembles everything a page needs. Each source fails soft:
// the brain falls back to the saved snapshot, requests fall back to none.

export async function getTrackerData(): Promise<TrackerData> {
  let initiatives = snapshot.initiatives as Initiative[];
  let brainSource: TrackerData["brainSource"] = "snapshot";
  let asOf = snapshot.asOf;
  let sources = snapshot.sources as Record<string, Source>; // saved copy, topped up from the live Sources tab
  let categories: TrackerData["categories"] = {};
  let requests: TrackerData["requests"] = [];
  let requestsSource: TrackerData["requestsSource"] = "none";

  if (sheetsConfigured()) {
    const brainId = process.env.BRAIN_SHEET_ID;
    const [brain, src, cat] = await Promise.allSettled([
      brainId ? readSheet(brainId) : Promise.reject(new Error("no id")),
      brainId ? readSheet(brainId, "Sources!A1:ZZ500") : Promise.reject(new Error("no id")),
      brainId ? readSheet(brainId, "Categories!A1:B200") : Promise.reject(new Error("no id")),
    ]);
    if (cat.status === "fulfilled") categories = categoriesFromRows(cat.value) ?? {};
    else console.error("Categories tab:", cat.reason);
    if (src.status === "fulfilled") sources = { ...sources, ...sourcesFromRows(src.value) };
    else console.error("Sources tab:", src.reason);
    if (brain.status === "fulfilled") {
      const rows = brainFromRows(brain.value);
      if (rows) { initiatives = rows; brainSource = "live"; asOf = new Date().toISOString().slice(0, 10); }
    } else console.error("Brain sheet:", brain.reason);
  }

  // Projects from other files that aren't in the Brain yet (data/extra.json). Corrections fix the saved copy only;
  // the live sheet is the source of truth. Team renames (typo fixes) apply either way.
  const fix = extra.corrections as Record<string, Partial<Initiative>>, rename = extra.teams as Record<string, string>;
  if (brainSource === "snapshot") initiatives = initiatives.map((i) => (fix[i.id] ? { ...i, ...fix[i.id] } : i));
  const have = new Set(initiatives.map((i) => i.id));
  initiatives = initiatives.concat((extra.initiatives as Initiative[]).filter((i) => !have.has(i.id)))
    .map((i) => (rename[i.team] ? { ...i, team: rename[i.team] } : i));
  sources = { ...extra.sources, ...sources };

  let state = { decisions: {}, edits: {} } as Awaited<ReturnType<typeof loadState>>;
  let storeError = false;
  try {
    state = await loadState();
    requests = requests.concat(await loadRequests()); // sent through the site's own form
    if (storeReady()) requestsSource = "live";
  } catch (e) { console.error("Store:", e); storeError = true; }

  if (!requests.length && process.env.DEMO_DATA === "1") { requests = demoRequests(); requestsSource = "demo"; }

  return {
    asOf, brainSource, requestsSource, initiatives, sources, categories,
    requests, decisions: state.decisions, edits: state.edits, storeReady: storeReady() && !storeError, storeError,
  };
}
