import { jsonObject } from "@/lib/http/body";
import type { Prisma } from "@prisma/client";
import { clientIp } from "@/lib/client-ip";
import { NextResponse } from "next/server";
import { isPastSlot } from "@/lib/booking/past-slot";
import { getT } from "@/lib/i18n/server";
import prisma from "@/lib/prisma";
import { sendOwnerAlert } from "@/lib/booking/notify";
import { sendOrRetry } from "@/lib/mail/retry";
import { ensureBookingColumns } from "@/lib/booking/db";
import { createMeeting } from "@/lib/meeting-providers";
import { isValidEmail, requireAdmin, checkRateLimit } from "@/lib/require-admin";
import { listLimit } from "@/lib/admin/list-limit";
import { findTopicByName } from "@/lib/booking/services";
import { recordAttribution } from "@/lib/growth/attribution";
import {
  getAvailability,
  parseBookingDate,
  slotsForDate,
  BOOKING_TIMEZONE,
} from "@/lib/booking/availability";
import stripe from "@/lib/stripe";

// Staff only. This returns every customer's name, email, phone, company and
// private notes — it was reachable by anyone until now. POST below stays
// public, because that is the booking form itself.
/** How long the booking response will wait on confirmation emails. */
const EMAIL_TIMEOUT_MS = 5000;

/** Resolve when `p` settles or `ms` elapses, whichever comes first. */
function withTimeout(p: Promise<unknown>, ms: number): Promise<unknown> {
  return Promise.race([
    p,
    new Promise((resolve) => setTimeout(resolve, ms)),
  ]);
}

export async function GET(req: Request) {
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const where: Record<string, unknown> = {};

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    if (from || to) {
      where.date = {};
      if (from) (where.date as Record<string, unknown>).gte = new Date(from);
      if (to) (where.date as Record<string, unknown>).lte = new Date(to);
    }

    const appointments = await prisma.appointment.findMany({
      where,
      orderBy: { date: "desc" },
      // Every booking ever made, with full contact details, in one response.
      // Capped; the admin list filters by status and date range anyway.
      take: listLimit(req.url, { def: 500, max: 5000 }),
    });

    return NextResponse.json(appointments);
  } catch (error) {
    console.error("[GET /api/appointments]", error);
    return NextResponse.json(
      { error: "Failed to fetch appointments" },
      { status: 500 }
    );
  }
}

/** Books the slot, or null when someone else just took it: one booking at a time per day. */
async function createIfFree(dayStart: Date, dayEnd: Date, data: Prisma.AppointmentUncheckedCreateInput) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`appointment:${dayStart.toISOString().slice(0, 10)}`}))`;
    const taken = await tx.appointment.count({
      where: { date: { gte: dayStart, lte: dayEnd }, timeSlot: data.timeSlot, status: { not: "CANCELLED" } },
    });
    return taken ? null : tx.appointment.create({ data });
  });
}

export async function POST(req: Request) {
  // The attendance, alert and reminder columns (lib/booking/db.ts) before any booking is written.
  await ensureBookingColumns().catch(() => {});
  const t = await getT();
  try {
    // Unauthenticated, and every accepted booking sends two emails — one of
    // them to an address the caller chooses. Without a cap this is both a slot
    // exhaustion vector and a mail relay: nine bookings in a row went through
    // before this was added.
    //
    // Two limits, because they guard different things. The loose one stops a
    // flood of requests; the tight one, consumed further down only when a
    // booking is actually about to be written, stops slot hoarding without
    // punishing someone who picks a blocked date a few times.
    // The full address, not a /24. checkRateLimit stores a keyed hash rather
    // than the address itself, so precision here costs nothing in retained
    // data — and a /24 put a whole office network on one shared allowance,
    // where five bookings an hour would have colleagues blocking each other.
    const ip =
      clientIp(req.headers);
    // With no forwarded header there is no caller to attribute to, and keying
    // on the literal "unknown" would put every visitor in one bucket — five
    // bookings and the site stops taking any. Fall back to the email instead,
    // so a limit can never be shared between unrelated people.
    const knownIp = ip !== "unknown";
    if (!(await checkRateLimit(`appointments:req:${ip}`, knownIp ? 30 : 300, 10 * 60_000))) {
      return NextResponse.json(
        { error: t("pages.api.tooMany") },
        { status: 429 },
      );
    }

    const body = await jsonObject(req);

    const {
      serviceType,
      date,
      timeSlot,
      firstName,
      lastName,
      email,
      phone,
      company,
      goalNotes,
      sessionId,
      scanToken,
    } = body;

    // Input validation
    if (!firstName || typeof firstName !== "string" || firstName.length > 100) {
      return NextResponse.json({ error: t("pages.api.invalidFirstName") }, { status: 400 });
    }
    if (!lastName || typeof lastName !== "string" || lastName.length > 100) {
      return NextResponse.json({ error: t("pages.api.invalidLastName") }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: t("pages.api.invalidEmail") }, { status: 400 });
    }
    for (const [key, value] of [
      ["pages.api.invalidPhone", phone],
      ["pages.api.invalidCompany", company],
      ["pages.api.invalidNotes", goalNotes],
    ] as const) {
      if (value != null && (typeof value !== "string" || value.length > 2000)) {
        return NextResponse.json({ error: t(key) }, { status: 400 });
      }
    }

    // The topic, its length and its price all come from the server's own list.
    // They used to be read straight off the request body, so a crafted call
    // could book a topic the site does not offer, at any price it liked, and
    // put arbitrary text into the notification emails and the admin UI.
    const topic = findTopicByName(serviceType);
    if (!topic) {
      return NextResponse.json({ error: t("pages.api.book.unknownTopic") }, { status: 400 });
    }
    const serviceDuration = topic.duration;
    const servicePrice = topic.price;
    const totalAmount = topic.price;

    const bookingDate = parseBookingDate(date);
    if (!bookingDate) {
      return NextResponse.json({ error: t("pages.api.book.invalidDate") }, { status: 400 });
    }
    // Past days and today's slots that have passed (or start within 30
    // minutes) are not bookable, judged in New York like the slots themselves.
    // Bookings are stored at UTC midnight of the chosen day.
    if (typeof timeSlot === "string" && isPastSlot(bookingDate.toISOString().slice(0, 10), timeSlot)) {
      return NextResponse.json({ error: t("pages.api.book.pastDate") }, { status: 400 });
    }

    // The form only ever offers configured days and slots, but nothing stopped
    // a direct POST: a Saturday at "3:17 AM" was accepted, which is a slot no
    // one is there for.
    // Only the times the owner offers on that date: its weekday plan, or the
    // date's own exception (lib/booking/availability.ts).
    const availability = await getAvailability();
    const offered = slotsForDate(availability, bookingDate.toISOString().slice(0, 10));
    if (!offered.length) {
      return NextResponse.json({ error: t("pages.api.book.dayClosed") }, { status: 400 });
    }
    if (typeof timeSlot !== "string" || !offered.includes(timeSlot)) {
      return NextResponse.json({ error: t("pages.api.book.slotNotOffered") }, { status: 400 });
    }

    const dayStart = bookingDate;
    const dayEnd = new Date(bookingDate.getTime() + 86_399_999);

    const blocked = await prisma.blockedDate.findFirst({
      where: { date: { gte: dayStart, lte: dayEnd } },
      select: { id: true },
    });
    if (blocked) {
      return NextResponse.json({ error: t("pages.api.book.dateUnavailable") }, { status: 400 });
    }

    // The form hides slots that /api/appointments/available reports as booked,
    // but nothing re-checked at write time — so a double-click, a retry after a
    // slow response, or two people on the page at once all produced overlapping
    // bookings for one slot. PENDING counts as taken, matching how `available`
    // computes bookedSlots.
    //
    // The write itself checks again under a lock (createIfFree), so two
    // simultaneous requests cannot both take the slot.
    const taken = await prisma.appointment.findFirst({
      where: {
        date: { gte: dayStart, lte: dayEnd },
        timeSlot,
        status: { not: "CANCELLED" },
      },
      select: { id: true },
    });
    if (taken) {
      return NextResponse.json(
        { error: t("pages.api.book.slotTaken") },
        { status: 409 },
      );
    }

    // Everything checks out, so this attempt is a real booking. Only now is
    // the per-IP booking allowance spent — a visitor who first tried a blocked
    // date or a taken slot has not used any of it up.
    const bookingKey = knownIp ? ip : `email:${String(email).toLowerCase()}`;
    if (!(await checkRateLimit(`appointments:new:${bookingKey}`, 5, 60 * 60_000))) {
      return NextResponse.json(
        {
          error: t("pages.api.book.tooManyBookings"),
        },
        { status: 429 },
      );
    }

    // Consultations carry no add-ons today; the columns stay so a paid tier can
    // reintroduce them without a migration.
    const addOnRecording = false;
    const addOnActionPlan = false;
    const addOnSlackAccess = false;

    if (totalAmount === 0) {
      // Free consultations confirm straight away and email the address given,
      // so each address may book two a day, and the site takes at most
      // FREE_BOOKINGS_PER_DAY (default 25) free bookings a day in all.
      const freeCap = Number(process.env.FREE_BOOKINGS_PER_DAY) > 0 ? Number(process.env.FREE_BOOKINGS_PER_DAY) : 25;
      if (
        !(await checkRateLimit(`appointments:free-to:${String(email).toLowerCase()}`, 2, 86_400_000)) ||
        !(await checkRateLimit("appointments:free:global", freeCap, 86_400_000))
      ) {
        return NextResponse.json({ error: t("pages.api.book.tooManyBookings") }, { status: 429 });
      }
      const tz = BOOKING_TIMEZONE;

      // The slot is taken first, then the meeting is created: the meeting
      // provider can take seconds, and two people booked the same time then.
      const reserved = await createIfFree(dayStart, dayEnd, {
          serviceType: topic.name,
          serviceDuration,
          servicePrice,
          date: bookingDate,
          timeSlot,
          timezone: tz,
          firstName,
          lastName,
          email,
          company: company ?? null,
          phone: phone ?? null,
          goalNotes: goalNotes ?? null,
          addOnRecording,
          addOnActionPlan,
          addOnSlackAccess,
          totalAmount,
          status: "CONFIRMED",
          paymentStatus: "free",
          confirmedAt: new Date(),
        });
      if (!reserved) return NextResponse.json({ error: t("pages.api.book.slotTaken") }, { status: 409 });
      const meetingLink = await createMeeting({
        serviceType: topic.name,
        date: bookingDate,
        timeSlot,
        timezone: tz,
        serviceDuration,
        firstName,
        lastName,
      }).catch((err) => {
        console.error("[appointments] meeting link", err instanceof Error ? err.message : err);
        return null;
      });
      const appointment = meetingLink
        ? await prisma.appointment.update({ where: { id: reserved.id }, data: { zoomLink: meetingLink } })
        : reserved;

      await recordAttribution({ kind: "appointment", refId: appointment.id, cookieHeader: req.headers.get("cookie"), headers: req.headers, amountCents: 0 });

      // Booked from a website scanner report (/book?scan=<token>): the call
      // unlocks that report. Best-effort; never fails the booking.
      if (typeof scanToken === "string" && scanToken) {
        await import("@/lib/scanner/unlock")
          .then((m) => m.unlockByCall(scanToken, String(email), appointment.id))
          .catch((err) => console.error("[appointments] scanner unlock", err));
      }

      // Link chat session to this appointment for expert intelligence
      if (sessionId && typeof sessionId === "string" && /^[A-Za-z0-9_-]{8,100}$/.test(sessionId)) {
        prisma.adminSettings.upsert({
          where: { key: `appt:sid:${appointment.id}` },
          update: { value: sessionId },
          create: { key: `appt:sid:${appointment.id}`, value: sessionId },
        }).catch(() => {});
      }

      // The appointment is already saved, so the emails are best-effort. Don't
      // hold the response open on them: an unreachable or slow mail provider
      // would leave the customer staring at a spinner on a booking that
      // actually succeeded, and they would submit again and double-book.
      // Sending continues in the background after the timeout — this runs on a
      // long-lived server, not a function that gets frozen on response.
      await withTimeout(
        // The client's confirmation (with "Will you attend?" and the calendar
        // invite) and the owner's alert, sent at once (lib/booking/notify.ts).
        Promise.allSettled([
          sendOrRetry("booking", appointment.id).catch((err) => console.error("[booking] client confirmation", err)),
          sendOwnerAlert(appointment),
        ]),
        EMAIL_TIMEOUT_MS,
      );

      return NextResponse.json(
        { appointmentId: appointment.id, checkoutUrl: null },
        { status: 201 }
      );
    }

    // totalAmount > 0 — create PENDING appointment then Stripe session
    const appointment = await createIfFree(dayStart, dayEnd, {
        serviceType: topic.name,
        serviceDuration,
        servicePrice,
        date: bookingDate,
        timeSlot,
        timezone: BOOKING_TIMEZONE,
        firstName,
        lastName,
        email,
        company: company ?? null,
        phone: phone ?? null,
        goalNotes: goalNotes ?? null,
        addOnRecording,
        addOnActionPlan,
        addOnSlackAccess,
        totalAmount,
        status: "PENDING",
        paymentStatus: "pending",
    });
    if (!appointment) return NextResponse.json({ error: t("pages.api.book.slotTaken") }, { status: 409 });

    const appointmentId = appointment.id;
    // Booked from a scanner report: link the scan so the team can open it
    // from the booking (the report itself unlocks only with a free call).
    if (typeof scanToken === "string" && scanToken) {
      await import("@/lib/scanner/unlock")
        .then((m) => m.linkScanToAppointment(scanToken, appointmentId))
        .catch((err) => console.error("[appointments] scanner link", err));
    }
    await recordAttribution({ kind: "appointment", refId: appointmentId, cookieHeader: req.headers.get("cookie"), headers: req.headers, amountCents: totalAmount });

    // An abandoned checkout must not hold the slot: Stripe expires it after
    // 30 minutes (checkout.session.expired cancels the booking), and a
    // failure here cancels it at once.
    const site = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "https://tiblogics.com").replace(/\/$/, "");
    let session: Awaited<ReturnType<typeof stripe.checkout.sessions.create>>;
    try {
    session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: topic.name },
            unit_amount: totalAmount,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${site}/book/success?appointmentId=${appointmentId}`,
      cancel_url: `${site}/book`,
      metadata: {
        appointmentId,
        serviceType: topic.name,
        clientEmail: email,
      },
      customer_email: email,
    });
    } catch (err) {
      await prisma.appointment.update({ where: { id: appointmentId }, data: { status: "CANCELLED", paymentStatus: "failed" } }).catch(() => {});
      throw err;
    }

    // Store the Stripe session ID on the appointment
    await prisma.appointment.update({
      where: { id: appointmentId },
      data: { stripeSessionId: session.id },
    });

    // Link chat session to appointment for expert intelligence
    if (sessionId && typeof sessionId === "string") {
      prisma.adminSettings.upsert({
        where: { key: `appt:sid:${appointmentId}` },
        update: { value: sessionId },
        create: { key: `appt:sid:${appointmentId}`, value: sessionId },
      }).catch(() => {});
    }

    return NextResponse.json(
      { appointmentId, checkoutUrl: session.url },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/appointments]", error);
    return NextResponse.json(
      { error: t("pages.api.book.failed") },
      { status: 500 }
    );
  }
}

