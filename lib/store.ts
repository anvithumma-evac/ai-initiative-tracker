import "server-only";
import { neon } from "@neondatabase/serverless";
import type { Decision, Edit, RequestItem } from "./types";

import { mkdir, readFile, writeFile } from "node:fs/promises";

// Shared team state (review decisions and board edits) lives in Postgres.
// Set DATABASE_URL (Vercel Postgres / Neon). Without it the site is read-only,
// except on a dev machine with LOCAL_STORE=1, which saves to data/local-state.json instead.

const LOCAL_FILE = "data/local-state.json";
type State = { decisions: Record<string, Decision>; edits: Record<string, Edit>; requests?: RequestItem[] };
const local = () => !process.env.DATABASE_URL && process.env.LOCAL_STORE === "1" && process.env.NODE_ENV !== "production";
export function storeReady() { return !!process.env.DATABASE_URL || local(); }

const readLocal = async (): Promise<State> => {
  try { return JSON.parse(await readFile(LOCAL_FILE, "utf8")); } catch { return { decisions: {}, edits: {} }; }
};
// shortcut: read-modify-write with no lock, fine for one person testing; use the database for a team.
const changeLocal = async (fn: (s: State) => void) => { const s = await readLocal(); fn(s); await writeFile(LOCAL_FILE, JSON.stringify(s, null, 2)); };

function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return neon(process.env.DATABASE_URL);
}

// The tables are created once by `npm run db:setup` (scripts/setup-db.mjs). If that was skipped,
// loadState fails and the page shows the "saved decisions couldn't load" banner.

const parseLinks = (v: string | null | undefined): Edit["links"] => {
  try { const a = v ? JSON.parse(v) : undefined; return Array.isArray(a) ? a : undefined; } catch { return undefined; }
};

export async function loadState(): Promise<{ decisions: Record<string, Decision>; edits: Record<string, Edit> }> {
  if (!storeReady()) return { decisions: {}, edits: {} };
  if (local()) return readLocal();
  const sql = db();
  const [d, e] = await Promise.all([sql`select * from decisions`, sql`select * from edits`]);
  const decisions: Record<string, Decision> = {};
  for (const r of d as Record<string, string>[]) {
    decisions[r.request_id] = { requestId: r.request_id, status: r.status as Decision["status"], owner: r.owner, effort: r.effort as Decision["effort"], note: r.note, decidedBy: r.decided_by, decidedAt: String(r.decided_at) };
  }
  const edits: Record<string, Edit> = {};
  for (const r of e as Record<string, string | null>[]) {
    edits[r.initiative_id!] = { initiativeId: r.initiative_id!, stage: (r.stage ?? undefined) as Edit["stage"], owner: r.owner ?? undefined, title: r.title ?? undefined, description: r.description ?? undefined, links: parseLinks(r.links), impact: (r.impact ?? undefined) as Edit["impact"], effort: (r.effort ?? undefined) as Edit["effort"], updatedBy: r.updated_by ?? "", updatedAt: String(r.updated_at) };
  }
  return { decisions, edits };
}

/** Requests sent through the site's own form. */
export async function loadRequests(): Promise<RequestItem[]> {
  if (!storeReady()) return [];
  if (local()) return (await readLocal()).requests ?? [];
  const rows = (await db()`select r.*, f.name as file_name from requests r left join request_files f on f.request_id = r.id order by r.submitted`) as Record<string, string>[];
  return rows.map((r) => ({ fileName: r.file_name ?? undefined, id: r.id, submitted: new Date(r.submitted).toISOString(), title: r.title, body: r.body, name: r.name, email: r.email, team: r.team, region: r.region, country: r.country, neededBy: r.needed_by, hours: r.hours, reach: r.reach, sensitive: r.sensitive }));
}

/** The request and its example file (if any) are saved together; a failed file leaves no half-saved request. */
export async function saveRequest(r: RequestItem, file?: { data: Buffer }) {
  if (local()) {
    if (file) { await mkdir("data/uploads", { recursive: true }); await writeFile(`data/uploads/${r.id}.bin`, file.data); }
    return changeLocal((s) => { s.requests = [...(s.requests ?? []), r]; });
  }
  const sql = db();
  await sql`insert into requests (id, submitted, title, body, name, email, team, region, country, needed_by, hours, reach, sensitive)
    values (${r.id}, ${r.submitted}, ${r.title}, ${r.body}, ${r.name}, ${r.email}, ${r.team}, ${r.region}, ${r.country}, ${r.neededBy}, ${r.hours}, ${r.reach}, ${r.sensitive})`;
  if (file) {
    try { await sql`insert into request_files (request_id, name, data) values (${r.id}, ${r.fileName}, decode(${file.data.toString("hex")}, 'hex'))`; }
    catch (e) { await sql`delete from requests where id = ${r.id}`; throw e; }
  }
}

export async function loadFile(id: string): Promise<Buffer | null> {
  if (local()) { try { return await readFile(`data/uploads/${id}.bin`); } catch { return null; } }
  const rows = (await db()`select encode(data, 'base64') as b from request_files where request_id = ${id}`) as { b: string }[];
  return rows[0] ? Buffer.from(rows[0].b, "base64") : null;
}

export async function saveDecision(d: Omit<Decision, "decidedAt">) {
  if (local()) return changeLocal((s) => { s.decisions[d.requestId] = { ...d, decidedAt: new Date().toISOString() }; });
  await db()`insert into decisions (request_id, status, owner, effort, note, decided_by, decided_at)
    values (${d.requestId}, ${d.status}, ${d.owner}, ${d.effort}, ${d.note}, ${d.decidedBy}, now())
    on conflict (request_id) do update set status = excluded.status, owner = excluded.owner, effort = excluded.effort,
      note = excluded.note, decided_by = excluded.decided_by, decided_at = now()`;
}

export async function deleteDecision(requestId: string) {
  if (local()) return changeLocal((s) => { delete s.decisions[requestId]; });
  await db()`delete from decisions where request_id = ${requestId}`;
}

// Failed team sign-ins, so the team password can't be guessed by trying over and over. The table is made on first use.
// Limits per 15 minutes: 10 per network address, 100 from everyone (a burst of guesses locks sign-in for 15 minutes).
let failTable: Promise<unknown> | undefined;
async function failures() {
  const sql = db();
  failTable ??= sql`create table if not exists sign_in_failures (ip text not null, at timestamptz not null default now())`
    .catch((err) => { failTable = undefined; throw err; });
  await failTable;
  return sql;
}
export async function signInBlocked(ip: string): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  const [r] = await (await failures())`select count(*) filter (where ip = ${ip})::int as mine, count(*)::int as everyone
    from sign_in_failures where at > now() - interval '15 minutes'`;
  return r.mine >= 10 || r.everyone >= 100;
}
export async function recordSignInFailure(ip: string) {
  if (!process.env.DATABASE_URL) return;
  const sql = await failures();
  await sql`insert into sign_in_failures (ip) values (${ip})`;
  await sql`delete from sign_in_failures where at < now() - interval '1 day'`;
}

// The title and description columns came after the first setup; add them once per server start if missing.
let editColumns: Promise<unknown> | undefined;

/** Fields left out are kept as they were; fields named in `clear` go back to the original value. */
export async function saveEdit(e: Omit<Edit, "updatedAt">, clear: string[] = []) {
  const c = (k: string) => clear.includes(k);
  if (local()) return changeLocal((s) => {
    const cur: Edit = s.edits[e.initiativeId] ?? { initiativeId: e.initiativeId, updatedBy: "", updatedAt: "" };
    for (const k of ["stage", "owner", "title", "description", "links", "impact", "effort"] as const) {
      if (c(k)) delete cur[k]; else if (e[k] !== undefined) Object.assign(cur, { [k]: e[k] });
    }
    s.edits[e.initiativeId] = { ...cur, updatedBy: e.updatedBy, updatedAt: new Date().toISOString() };
  });
  const sql = db();
  editColumns ??= sql`alter table edits add column if not exists title text, add column if not exists description text, add column if not exists links text`
    .catch((err) => { editColumns = undefined; throw err; });
  await editColumns;
  const links = e.links ? JSON.stringify(e.links) : null;
  await sql`insert into edits (initiative_id, stage, owner, title, description, links, impact, effort, updated_by, updated_at)
    values (${e.initiativeId}, ${e.stage ?? null}, ${e.owner ?? null}, ${e.title ?? null}, ${e.description ?? null}, ${links}, ${e.impact ?? null}, ${e.effort ?? null}, ${e.updatedBy}, now())
    on conflict (initiative_id) do update set
      stage = case when ${c("stage")}::boolean then null else coalesce(excluded.stage, edits.stage) end,
      owner = case when ${c("owner")}::boolean then null else coalesce(excluded.owner, edits.owner) end,
      title = case when ${c("title")}::boolean then null else coalesce(excluded.title, edits.title) end,
      description = case when ${c("description")}::boolean then null else coalesce(excluded.description, edits.description) end,
      links = case when ${c("links")}::boolean then null else coalesce(excluded.links, edits.links) end,
      impact = case when ${c("impact")}::boolean then null else coalesce(excluded.impact, edits.impact) end,
      effort = case when ${c("effort")}::boolean then null else coalesce(excluded.effort, edits.effort) end,
      updated_by = excluded.updated_by, updated_at = now()`;
}
