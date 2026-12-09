import { NextRequest, NextResponse } from "next/server";
import { secretEquals } from "@/lib/require-admin";
import { runBookingJobs } from "@/lib/booking/cron";

// Booking reminders (24 hours and 1 hour before) and retries of owner alerts
// that failed. Run every 15 minutes: npm run cron bookings. Bearer CRON_SECRET only.
export const maxDuration = 120;

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const auth = req.headers.get("authorization");
  if (!secretEquals(auth?.startsWith("Bearer ") ? auth.slice(7) : null, cronSecret)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const r = await runBookingJobs();
    return NextResponse.json(r, { status: r.errors.length ? 207 : 200 });
  } catch (err) {
    console.error("[cron/bookings]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
