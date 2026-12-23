import { refusedWrite } from "@/lib/http/db-error";
import { jsonObject } from "@/lib/http/body";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { cleanDates, cleanSlots, cleanWeek, getAvailability } from "@/lib/booking/availability";

// GET is public: the booking form reads the weekday plan and the date
// exceptions. POST is staff only: it rewrites what the form offers.
export async function GET() {
  const availability = await getAvailability();
  return NextResponse.json(availability, { headers: { "Cache-Control": "no-store" } });
}

const save = (key: string, value: string) => prisma.adminSettings.upsert({ where: { key }, update: { value }, create: { key, value } });

/**
 * Saves the plan: { week: { "1": ["9:00 AM", …], … }, dates: { "2026-12-24": [] } }.
 * The older { days, slots } shape is still accepted (the same times every day).
 */
export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  try {
    const body = await jsonObject(req);
    let week = cleanWeek(body?.week);
    if (!body?.week && Array.isArray(body?.days)) {
      const slots = cleanSlots(body?.slots);
      week = Object.fromEntries(
        [...new Set((body.days as unknown[]).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].map((d) => [String(d), slots]),
      );
      week = cleanWeek(week);
    }
    // An empty plan would close booking entirely and read as a bug rather
    // than a decision: at least one weekday needs a time.
    if (!Object.keys(week).length) {
      return NextResponse.json({ error: 'Open at least one day with one time. Times look like "9:00 AM".' }, { status: 400 });
    }
    const dates = cleanDates(body?.dates);
    const days = Object.keys(week).map(Number).sort();
    await Promise.all([
      save("avail_week", JSON.stringify(week)),
      save("avail_dates", JSON.stringify(dates)),
      // Kept for anything still reading the older keys.
      save("avail_days", days.join(",")),
      save("avail_slots", cleanSlots(Object.values(week).flat()).join(",")),
    ]);
    return NextResponse.json({ ok: true, ...(await getAvailability()) });
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}
