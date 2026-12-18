// Creates the tables once. Run: npm run db:setup (reads DATABASE_URL from .env.local; safe to run again).
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set (put it in .env.local)."); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);

await sql`create table if not exists decisions (
  request_id text primary key, status text not null, owner text not null default '', effort text not null default '',
  note text not null default '', decided_by text not null default '', decided_at timestamptz not null default now())`;
await sql`create table if not exists edits (
  initiative_id text primary key, stage text, owner text, title text, description text, links text, impact text, effort text,
  updated_by text not null default '', updated_at timestamptz not null default now())`;
await sql`create table if not exists requests (
  id text primary key, submitted timestamptz not null default now(), title text not null, body text not null, name text not null default '',
  email text not null, team text not null default '', region text not null, country text not null default '', needed_by text not null default '',
  hours text not null default '', reach text not null default '', sensitive text not null default '')`;
await sql`create table if not exists request_files (
  request_id text primary key references requests(id) on delete cascade, name text not null, data bytea not null)`;
await sql`create index if not exists requests_email on requests (email)`;
console.log("Tables are ready.");
