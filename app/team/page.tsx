import { redirect } from "next/navigation";
import SignIn from "@/components/SignIn";
import Tracker from "@/components/Tracker";
import { authConfigured, currentUser, demoLogin, teamUser } from "@/lib/auth";
import { getTrackerData } from "@/lib/data";

export const dynamic = "force-dynamic";

// AI team page: every request and every initiative. Signed-in people outside the team go back to the request form.
export default async function TeamPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await currentUser();
  if (!user) return <SignIn error={(await searchParams).error} />;
  if (!teamUser(user)) redirect("/");
  return <Tracker data={await getTrackerData()} signedInAs={authConfigured() || demoLogin() ? user : undefined} />;
}
