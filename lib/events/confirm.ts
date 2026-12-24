import prisma from "@/lib/prisma";
import { sendAdminNewRegistrationAlert } from "@/lib/resend";
import { sendOrRetry } from "@/lib/mail/retry";
import { sendEventWelcomeEmail } from "./emails";
import { SEAT_STATUSES } from "./statuses";
import { groupNotePrefix } from "./seat-pricing";

/**
 * After an event booking is paid for (or confirmed free): the admin alert,
 * and the welcome email to the booker and to every extra seat of a group
 * booking. The caller marks the registrations paid first, once.
 */
export async function confirmEventRegistration(registrationId: string): Promise<void> {
  const reg = await prisma.eventRegistration.findUniqueOrThrow({ where: { id: registrationId } });
  const extras = reg.confirmationNumber
    ? await prisma.eventRegistration.findMany({ where: { notes: { startsWith: groupNotePrefix(reg.confirmationNumber) } } })
    : [];

  sendAdminNewRegistrationAlert({
    firstName: reg.firstName,
    lastName: reg.lastName,
    email: reg.email,
    eventName: reg.eventName,
    confirmationNumber: reg.confirmationNumber ?? undefined,
    whatsapp: reg.whatsapp,
  }).catch((err) => console.error("[events] admin alert failed:", err instanceof Error ? err.message : err));

  const event = await prisma.event.findUnique({ where: { slug: reg.eventSlug } });
  if (!event) {
    console.error(`[events] no event ${reg.eventSlug}: welcome email not sent (${reg.id})`);
    return;
  }
  for (const r of [reg, ...extras]) {
    if (!r.email.includes("@")) continue;
    await sendOrRetry("event", r.id).catch((err) => console.error(`[events] welcome email failed (${r.id}):`, err instanceof Error ? err.message : err));
  }
}

/** The welcome email of one seat, while it is held (lib/mail/retry.ts). */
export async function sendWelcome(registrationId: string): Promise<void> {
  const reg = await prisma.eventRegistration.findUnique({ where: { id: registrationId } });
  if (!reg || !SEAT_STATUSES.includes(reg.status)) return;
  const event = await prisma.event.findUnique({ where: { slug: reg.eventSlug } });
  if (event) await sendEventWelcomeEmail(reg, event);
}
