import { redirect } from "next/navigation";
import SignIn from "@/components/SignIn";
import Tracker from "@/components/Tracker";
import { authConfigured, currentUser, demoLogin, teamUser } from "@/lib/auth";
import { getTrackerData } from "@/lib/data";

export const dynamic = "force-dynamic";

// AI team page: every request and every initiative. Anyone else goes back to the request form.
export default async function TeamPage() {
  const user = await currentUser();
  if (!user) return <SignIn />;
  if (!teamUser(user)) redirect("/");
  return <Tracker data={await getTrackerData()} signedInAs={authConfigured() || demoLogin() ? user : undefined} />;
}
