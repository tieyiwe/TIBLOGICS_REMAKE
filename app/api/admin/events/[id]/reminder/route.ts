import { readBody } from "@/lib/http/body";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendSessionReminder, sessionDates } from "@/lib/events/emails";
import { SEAT_STATUSES } from "@/lib/events/statuses";
import { requireAdmin } from "@/lib/require-admin";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Staff only. A bare session check passed here for TIBLOGICS Learn students
  // too, since learners share this NextAuth instance — requireAdmin rejects them.
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  const { id } = await params;
  const sessionNumber = Number((await readBody<{ sessionNumber: number }>(req)).sessionNumber);
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });
  const dates = sessionDates(event);
  if (!dates.length) return NextResponse.json({ error: "Set the event's date first." }, { status: 400 });
  if (!Number.isInteger(sessionNumber) || sessionNumber < 1 || sessionNumber > dates.length) {
    return NextResponse.json({ error: `This event has ${dates.length} session${dates.length === 1 ? "" : "s"}.` }, { status: 400 });
  }

  const registrations = await prisma.eventRegistration.findMany({
    where: { eventSlug: event.slug, status: { in: SEAT_STATUSES } },
  });

  if (registrations.length === 0) {
    return NextResponse.json({ ok: true, sent: 0, failed: 0, message: "No paid registrations found." });
  }

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const reg of registrations) {
    try {
      await sendSessionReminder(reg, event, sessionNumber);
      sent++;
    } catch (err) {
      failed++;
      errors.push(`${reg.email}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log(`[reminder] Session ${sessionNumber} — sent:${sent} failed:${failed}`);
  return NextResponse.json({ ok: true, sent, failed, errors });
}
