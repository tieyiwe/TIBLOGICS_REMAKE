import { readBody } from "@/lib/http/body";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createMeeting } from "@/lib/meeting-providers";
import { requireAdmin } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { sendClientConfirmation } from "@/lib/booking/notify";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // Staff only. A bare session check passed here for TIBLOGICS Learn students
  // too, since learners share this NextAuth instance — requireAdmin rejects them.
  const csrf = csrfGuard(req);
  if (csrf) return csrf;
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  const { id } = await params;
  const { meetingLink: manualLink, resendOnly } = await readBody<{ meetingLink?: string | null; resendOnly?: boolean }>(req);

  // This link is stored and then emailed to the customer as a clickable button,
  // so only an http(s) URL is accepted — not `javascript:` or arbitrary text.
  if (
    manualLink !== undefined &&
    manualLink !== null &&
    (typeof manualLink !== "string" || manualLink.length > 2048 || !/^https?:\/\//i.test(manualLink))
  ) {
    return NextResponse.json({ error: "meetingLink must be an http(s) URL" }, { status: 400 });
  }

  const appt = await prisma.appointment.findUnique({ where: { id } });
  if (!appt) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let resolvedLink: string | null = manualLink ?? appt.zoomLink ?? null;

  if (!resendOnly) {
    if (!resolvedLink) {
      resolvedLink = await createMeeting({
        serviceType: appt.serviceType,
        date: appt.date,
        timeSlot: appt.timeSlot,
        timezone: appt.timezone,
        serviceDuration: appt.serviceDuration ?? "60 min",
        firstName: appt.firstName,
        lastName: appt.lastName,
      });
    }

    await prisma.appointment.update({
      where: { id },
      data: {
        status: "CONFIRMED",
        confirmedAt: new Date(),
        zoomLink: resolvedLink,
      },
    });
  } else {
    // A resend without a link keeps the one on the booking (null erased it).
    if (manualLink) {
      resolvedLink = manualLink;
      await prisma.appointment.update({
        where: { id },
        data: { zoomLink: resolvedLink },
      });
    }
  }

  // The client's confirmation, with "Will you attend?" and the calendar invite.
  const fresh = await prisma.appointment.findUnique({ where: { id } });
  let emailed = false;
  if (fresh) {
    emailed = await sendClientConfirmation(fresh).then(
      () => true,
      (err) => (console.error("[admin/appointments/confirm] email", err instanceof Error ? err.message : err), false),
    );
  }

  return NextResponse.json({ success: true, status: resendOnly ? appt.status : "CONFIRMED", meetingLink: resolvedLink, emailed });
}
