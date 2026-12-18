import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { allowedDomain, currentUser, teamUser } from "@/lib/auth";
import { openGuard } from "@/lib/guard";
import { requestFromForm, workEmail } from "@/lib/requestForm";
import { loadRequests, saveRequest } from "@/lib/store";
import { MAX_UPLOAD, checkUpload } from "@/lib/upload";

// shortcut: limits counted from stored requests, enough to stop a runaway script. The form is open to anyone,
// so if it gets abused, add a Vercel Firewall rate-limit rule on /api/requests.
const PER_EMAIL_HOUR = 10, ALL_HOUR = 60;

// Open to anyone: no sign-in needed, but only requests from a work email are accepted.
// Sent as multipart form data so an example file (PDF or .docx) can come with the text fields.
export async function POST(req: Request) {
  const bad = openGuard(req); if (bad) return bad;
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD + 64 * 1024) return NextResponse.json({ error: "The file is too big. The limit is 4 MB." }, { status: 413 });
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Couldn't read the form." }, { status: 400 });
  // Not signed in: the email they typed, if it's on the company domain. Signed in: their own email,
  // except the AI team, who can log a request for someone else by typing that person's email.
  const user = await currentUser(), typed = workEmail(form.get("email"), allowedDomain());
  const email = user ? (teamUser(user) && typed ? typed : user) : typed;
  const typedSomething = String(form.get("email") ?? "").trim() !== "";
  if (!email || (typedSomething && !typed)) return NextResponse.json({ error: `Use your @${allowedDomain()} email address.` }, { status: 400 });
  const r = requestFromForm(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")), email, `REQ-${randomUUID().replace(/-/g, "").slice(0, 12)}`);
  if (typeof r === "string") return NextResponse.json({ error: r }, { status: 400 });

  let file: { data: Buffer } | undefined;
  const f = form.get("file");
  if (f instanceof File && f.size > 0) {
    const data = Buffer.from(await f.arrayBuffer()), ok = checkUpload(f.name, data);
    if (typeof ok === "string") return NextResponse.json({ error: ok }, { status: 400 });
    r.fileName = ok.name; file = { data };
  }

  const recent = (await loadRequests()).filter((x) => Date.now() - Date.parse(x.submitted) < 36e5);
  if (recent.filter((x) => x.email === r.email).length >= PER_EMAIL_HOUR || recent.length >= ALL_HOUR) {
    return NextResponse.json({ error: "Too many requests in the last hour. Try again in an hour." }, { status: 429 });
  }
  await saveRequest(r, file);
  return NextResponse.json({ ok: true, id: r.id });
}
