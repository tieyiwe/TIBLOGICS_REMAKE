import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard, learnerStaff } from "@/lib/learn/account-status/admin-auth";
import { audit } from "@/lib/admin/audit";
import { cleanNudgeSettings, getNudgeSettings, saveNudgeSettings } from "@/lib/learn/nudges/settings";
import { dueLearners, nudgeLearner } from "@/lib/learn/nudges/run";

// Admin › ARFA › Progress: "come back" email settings (PATCH) and "Send now"
// for one stalled learner (POST). Reading needs learner access; changes need
// learner management. Both are audited.

export const dynamic = "force-dynamic";

const Settings = z.object({
  enabled: z.boolean(),
  days: z.number().int().min(2).max(60),
  repeatDays: z.number().int().min(2).max(60),
  max: z.number().int().min(1).max(3),
});

export async function GET() {
  const { error } = await learnerStaff("read");
  if (error) return error;
  return NextResponse.json({ settings: await getNudgeSettings() });
}

export async function PATCH(req: NextRequest) {
  const { session, error } = await learnerStaff("manage");
  if (error) return error;
  const bad = csrfGuard(req);
  if (bad) return bad;
  const parsed = Settings.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the numbers: days 2 to 60, at most 3 emails." }, { status: 400 });
  const s = cleanNudgeSettings(parsed.data);
  await saveNudgeSettings(s);
  await audit({ email: session.user.email ?? "", name: session.user.name, role: session.user.isAdmin ? "admin" : "staff" }, "learn.nudges.settings", { type: "settings", id: "learn_stall_nudges" }, { ...s }).catch(() => {});
  return NextResponse.json({ ok: true, settings: s });
}

export async function POST(req: NextRequest) {
  const { session, error } = await learnerStaff("manage");
  if (error) return error;
  const bad = csrfGuard(req);
  if (bad) return bad;
  if (!(await checkRateLimit(`learn-nudge-now:${session.user.email}`, 30, 60 * 60_000))) {
    return NextResponse.json({ error: "Too many emails this hour. Try again later." }, { status: 429 });
  }
  const parsed = z.object({ studentId: z.string().min(1).max(64) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  // The same rules as the scheduled run (opted out, under 18, suspended, too
  // soon, all emails used): only learners due one now can be sent one now,
  // except that "too soon after going quiet" is waived by an admin's choice.
  const s = await getNudgeSettings();
  const due = (await dueLearners({ ...s, days: 1 }, 5000)).find((l) => l.studentId === parsed.data.studentId);
  if (!due) return NextResponse.json({ error: "This learner can't get one now: emailed recently, all emails used, opted out, under 18, or active again." }, { status: 409 });
  const sent = await nudgeLearner(due, due.sentThisSpell + 1).catch(() => false);
  if (!sent) return NextResponse.json({ error: "No open, unfinished track to write about, or the email could not be sent." }, { status: 409 });
  await audit({ email: session.user.email ?? "", name: session.user.name, role: session.user.isAdmin ? "admin" : "staff" }, "learn.nudges.send", { type: "learner", id: due.studentId, label: due.email }, { step: due.sentThisSpell + 1 }).catch(() => {});
  return NextResponse.json({ ok: true });
}
