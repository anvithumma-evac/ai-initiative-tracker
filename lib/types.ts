export const STAGES = ["Idea", "Piloting", "Deployed"] as const;
export type Stage = (typeof STAGES)[number];
export const REGIONS = ["India", "Africa", "Global", "US/GRS"] as const;
export const RATINGS = ["Low", "Medium", "High"] as const;
export type Rating = (typeof RATINGS)[number];

export interface Source { title: string; url: string; kind: string }
export interface Link { title: string; url: string }

export interface Initiative {
  id: string;
  title: string;
  description: string;
  region: string;
  team: string;
  stage: Stage;
  family: string;
  scoping: string;
  country: string;
  programType: string;
  aiType: string;
  sources: string[];
  /** Sources the AI team set by hand; shown instead of `sources` when present. */
  links?: Link[];
  owner?: string;
  impact?: Rating;
  effort?: Rating;
  /** Set when the initiative came from an approved request. */
  fromRequest?: string;
}

export interface RequestItem {
  id: string;
  submitted: string;
  title: string;
  body: string;
  name: string;
  email: string;
  team: string;
  region: string;
  country: string;
  neededBy: string;
  hours: string;
  reach: string;
  sensitive: string;
  /** Name of an uploaded example file (PDF or .docx), when the request has one. */
  fileName?: string;
}

export type DecisionStatus = "approved" | "rejected" | "hold";
export interface Decision {
  requestId: string;
  status: DecisionStatus;
  owner: string;
  effort: Rating | "";
  note: string;
  decidedBy: string;
  decidedAt: string;
}

export interface Edit {
  initiativeId: string;
  stage?: Stage;
  owner?: string;
  title?: string;
  description?: string;
  /** Replaces the initiative's sources when set. */
  links?: Link[];
  impact?: Rating;
  effort?: Rating;
  updatedBy: string;
  updatedAt: string;
}

export interface TrackerData {
  asOf: string;
  brainSource: "live" | "snapshot";
  requestsSource: "live" | "none" | "demo";
  initiatives: Initiative[];
  sources: Record<string, Source>;
  /** Allowed values from the Brain's Categories tab (keys are lower case, e.g. "country"); empty when not live. */
  categories: Record<string, string[]>;
  requests: RequestItem[];
  decisions: Record<string, Decision>;
  edits: Record<string, Edit>;
  storeReady: boolean;
  /** The database is set up but saved decisions couldn't be loaded; saving is switched off. */
  storeError: boolean;
}
