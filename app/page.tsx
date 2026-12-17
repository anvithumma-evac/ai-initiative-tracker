import RequestPage from "@/components/RequestPage";
import SignIn from "@/components/SignIn";
import { authConfigured, currentUser, demoLogin, teamUser } from "@/lib/auth";
import { getTrackerData } from "@/lib/data";
import { forRequester } from "@/lib/requestForm";

// Requester page. Rendered per request; Google Sheets reads are cached for 10 minutes in lib/sheets.ts.
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await currentUser();
  if (!user) return <SignIn error={(await searchParams).error} />;
  const data = await getTrackerData();
  // Pick-lists come from the Brain: the Categories tab when live, otherwise the values already in the initiatives.
  const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const teams = uniq(data.initiatives.map((i) => i.team));
  const countries = data.categories.country ?? uniq(data.initiatives.flatMap((i) => i.country.split(/[,;/]/)));
  // Only this person's own requests are sent to the browser.
  return <RequestPage teams={teams} countries={countries} email={user} mine={forRequester(data.requests, data.decisions, user)} canSave={data.storeReady} isTeam={teamUser(user)} signOut={authConfigured() || demoLogin()} />;
}
