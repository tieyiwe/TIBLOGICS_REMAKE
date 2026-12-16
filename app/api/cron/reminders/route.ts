import { NextRequest, NextResponse } from "next/server";
import { secretEquals } from "@/lib/require-admin";
import { runReminders } from "@/lib/learn/reminders/cron";

// Study reminders by WhatsApp (or email for learners who chose only email).
// At most one per learner per local day, claimed before sending, so run it
// hourly: npm run cron reminders. Bearer CRON_SECRET only (no query string).
// Also sends the owner's weekly growth email on Monday mornings.
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const auth = req.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!secretEquals(bearer, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const report = await runReminders();
    // The owner's weekly growth email rides on this hourly job: it goes out
    // once, on Monday from 8:00 owner time (lib/analytics/weekly-email.ts).
    const weeklyGrowthEmail = await import("@/lib/analytics/weekly-email").then((m) => m.maybeSendWeeklyEmail()).catch(() => "failed");
    // Booking reminders and alert retries also ride here, in case the
    // 15-minute bookings job is not scheduled (lib/booking/cron.ts).
    const bookings = await import("@/lib/booking/cron").then((m) => m.runBookingJobs()).catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));
    // "Come back" emails to learners who went quiet in a track (lib/learn/nudges).
    const nudges = await import("@/lib/learn/nudges/run").then((m) => m.runNudges()).catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));
    return NextResponse.json({ ...report, weeklyGrowthEmail, bookings, nudges }, { status: report.errors.length > 0 ? 207 : 200 });
  } catch (err) {
    console.error("[cron/reminders]", err);
    return NextResponse.json({ error: "The job failed; details are in the server log." }, { status: 500 });
  }
}
