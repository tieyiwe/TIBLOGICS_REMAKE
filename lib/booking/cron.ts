import prisma from "@/lib/prisma";
import { ensureBookingColumns } from "./db";
import { getBookingSettings, sendOwnerAlert, sendReminder, startOf } from "./notify";

// The bookings job (npm run cron bookings, every 15 minutes; the hourly
// reminders job also runs it): resends owner alerts that failed, and sends
// the client reminders 24 hours and 1 hour before. Each reminder is claimed
// before it is sent, so overlapping runs never send one twice.

export interface BookingRun {
  alertsRetried: number;
  reminders24: number;
  reminders1: number;
  errors: string[];
}

export async function runBookingJobs(now = new Date()): Promise<BookingRun> {
  await ensureBookingColumns();
  const out: BookingRun = { alertsRetried: 0, reminders24: 0, reminders1: 0, errors: [] };
  const settings = await getBookingSettings();
  const soon = await prisma.appointment.findMany({
    // Bookings are stored at UTC midnight of their New York day: two days back
    // still covers a late-evening meeting today.
    where: { status: "CONFIRMED", date: { gte: new Date(now.getTime() - 2 * 86_400_000), lte: new Date(now.getTime() + 3 * 86_400_000) } },
  });

  // Owner alerts that did not go out (at most 5 tries per booking).
  const failed = await prisma.appointment.findMany({
    where: { status: "CONFIRMED", alertSentAt: null, alertTries: { lt: 5 }, createdAt: { gte: new Date(now.getTime() - 7 * 86_400_000), lte: new Date(now.getTime() - 60_000) } },
    take: 20,
  });
  for (const a of failed) if (await sendOwnerAlert(a)) out.alertsRetried++;

  for (const a of soon) {
    const ms = startOf(a).getTime() - now.getTime();
    if (ms <= 0) continue;
    const kind = settings.reminder1 && ms <= 75 * 60_000 && !a.reminder1At ? "1h" : settings.reminder24 && ms <= 24 * 3_600_000 && ms > 2 * 3_600_000 && !a.reminder24At ? "24h" : null;
    if (!kind) continue;
    const field = kind === "1h" ? "reminder1At" : "reminder24At";
    const claim = await prisma.appointment.updateMany({ where: { id: a.id, [field]: null, status: "CONFIRMED" }, data: { [field]: now } });
    if (claim.count !== 1) continue;
    try {
      await sendReminder(a, kind, now);
      if (kind === "1h") out.reminders1++;
      else out.reminders24++;
    } catch (err) {
      // Not sent: free the claim so the next run tries again.
      await prisma.appointment.updateMany({ where: { id: a.id }, data: { [field]: null } }).catch(() => {});
      out.errors.push(`${a.id} ${kind}: ${err instanceof Error ? err.message : String(err)}`.slice(0, 200));
    }
  }
  return out;
}
