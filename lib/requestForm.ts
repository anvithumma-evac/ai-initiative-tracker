import { REGIONS } from "./types.ts";
import type { RequestItem } from "./types.ts";

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Builds a request from the form body. The email, id and time come from the server, never from the body. Returns an error message when something is missing. */
export function requestFromForm(b: Record<string, unknown>, email: string, id: string, now = new Date()): RequestItem | string {
  const title = clip(b.title, 150), body = clip(b.body, 2000), region = clip(b.region, 20);
  if (title.length < 3) return "Please give the request a title.";
  if (body.length < 10) return "Please say what you need and why.";
  if (!(REGIONS as readonly string[]).includes(region)) return "Please pick a region.";
  const sensitive = clip(b.sensitive, 3);
  return {
    id, submitted: now.toISOString(), title, body, name: clip(b.name, 120) || email.toLowerCase().split("@")[0], email: email.toLowerCase(),
    team: clip(b.team, 120), region, country: clip(b.country, 120), neededBy: clip(b.neededBy, 20), hours: clip(b.hours, 40),
    reach: clip(b.reach, 40), sensitive: sensitive === "Yes" || sensitive === "No" ? sensitive : "",
  };
}

/** The typed email, lowercased, if it is a plain (ASCII) address on the given domain, or on any domain when none is given; otherwise null. */
export function workEmail(v: unknown, domain?: string): string | null {
  const e = clip(v, 200).toLowerCase();
  return /^[a-z0-9._%+'-]+@[a-z0-9.-]+$/.test(e) && (!domain || e.endsWith(`@${domain.toLowerCase()}`)) ? e : null;
}
