import RequestPage from "@/components/RequestPage";
import { allowedDomain, authConfigured, currentUser, demoLogin, teamUser } from "@/lib/auth";
import { getTrackerData } from "@/lib/data";

// Request form, open to anyone: no sign-in needed. The server only accepts work emails.
// Rendered per request; Google Sheets reads are cached for 10 minutes in lib/sheets.ts.
export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await currentUser();
  const data = await getTrackerData();
  // Pick-lists come from the Brain: the Categories tab when live, otherwise the values already in the initiatives.
  const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const teams = uniq(data.initiatives.map((i) => i.team));
  const countries = data.categories.country ?? uniq(data.initiatives.flatMap((i) => i.country.split(/[,;/]/)));
  const signedIn = !!user && (authConfigured() || demoLogin());
  return <RequestPage teams={teams} countries={countries} email={signedIn ? user : undefined} domain={allowedDomain()} canSave={data.storeReady} isTeam={!!user && teamUser(user)} />;
}
