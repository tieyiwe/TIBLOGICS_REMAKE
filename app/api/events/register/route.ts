import { jsonObject } from "@/lib/http/body";
import { SEAT_STATUSES } from "@/lib/events/statuses";
import { clientIp } from "@/lib/client-ip";
import { randomInt } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { resolveCheckoutDiscount } from "@/lib/promotions/service";
import { requireAdmin } from "@/lib/require-admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { recordAttribution } from "@/lib/growth/attribution";
import { eventSeatLineItems, groupNote, groupNotePrefix, seatPrices, seatTotal } from "@/lib/events/seat-pricing";
import { confirmEventRegistration } from "@/lib/events/confirm";
import { onlyOpenCheckout } from "@/lib/payments/guard";


function generateConfirmationNumber(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let rand = "";
  // crypto.randomInt, not Math.random: the number is what a registrant uses
  // to cancel, so it should not be predictable from numbers already issued.
  for (let i = 0; i < 6; i++) rand += chars[randomInt(chars.length)];
  return `ARFA-${ymd}-${rand}`;
}

async function withinMailLimits(emails: string[]): Promise<boolean> {
  for (const to of new Set(emails.filter((e) => e.includes("@")))) {
    if (!(await checkRateLimit(`event-free-to:${to}`, 3, 86_400_000))) return false;
    if (!(await checkRateLimit("event-free:global", 300, 86_400_000))) return false;
  }
  return true;
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`event-register:${ip}`, 5, 60_000))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await jsonObject(req);

    const {
      firstName, lastName, email, whatsapp, role, goal, referral,
      // price, currency and location deliberately NOT taken from the body —
      // they come from the Event row below.
      paymentMethod, event: eventName, eventSlug: bodySlug,
      numSeats, additionalParticipants,
    } = body;

    if (!firstName || !lastName || !email || !paymentMethod || !eventName) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }
    if ([firstName, lastName, email, eventName].some((v) => typeof v !== "string") || !email.includes("@")) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }

    // The seats paid for and the people registered must be the same number:
    // naming more people than seats dropped them silently, and paying for
    // unnamed seats left them out of the count.
    const people = Array.isArray(additionalParticipants) ? additionalParticipants.length : 0;
    const seats = Math.max(1, Math.min(Math.floor(typeof numSeats === "number" && Number.isFinite(numSeats) ? numSeats : 1), 10));
    if (people !== seats - 1) {
      return NextResponse.json({ error: "Please give the name and email of each participant." }, { status: 400 });
    }

    const slugMap: Record<string, string> = {
      "AI Practical Training — June Cohort": "ai-practical-training-cohort-1",
    };
    const eventSlug = bodySlug ?? slugMap[eventName] ?? eventName.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    // The event has to exist, and its name, price and currency come from the
    // row — not from the request. They were read straight off the body, and
    // `price` feeds the Stripe line items for seats 2 and up, so a group
    // booking could be checked out at any amount the caller chose, zero
    // included. It also meant a registration could be recorded against an
    // event name that does not exist.
    const eventRow = await prisma.event.findUnique({
      where: { slug: eventSlug },
      select: {
        title: true, price: true, currency: true, published: true,
        registrationOpen: true, date: true, endDate: true, spots: true,
      },
    });
    if (!eventRow || !eventRow.published) {
      return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
    }

    // A cohort that has already run must not keep taking registrations. The
    // June cohort was still open three months after it finished, because
    // registrationOpen is set by hand and nobody clears it.
    const lastSession = eventRow.endDate ?? eventRow.date;
    const hasFinished =
      !!lastSession && lastSession.getTime() + 24 * 60 * 60 * 1000 < Date.now();
    if (!eventRow.registrationOpen || hasFinished) {
      return NextResponse.json(
        {
          error: hasFinished
            ? "That cohort has finished. Join the waitlist and we will tell you when the next one opens."
            : "Registration for that event is not open yet.",
        },
        { status: 409 },
      );
    }

    // `spots` is the cohort's capacity; seats already paid for are taken
    // (the row's own figure is never decremented, so comparing it alone let
    // every cohort overbook).
    if (typeof eventRow.spots === "number") {
      const taken = await prisma.eventRegistration.count({ where: { eventSlug, status: { in: SEAT_STATUSES } } });
      const left = Math.max(0, eventRow.spots - taken);
      if (left < seats) {
        return NextResponse.json(
          { error: left <= 0 ? "That cohort is full." : `Only ${left} seat${left === 1 ? "" : "s"} left.` },
          { status: 409 },
        );
      }
    }

    const resolvedEventName = eventRow.title;
    const resolvedCurrency = eventRow.currency;
    // Stored in cents on the row already, so no conversion here.
    const priceInt = eventRow.price;

    // Generate unique confirmation number (retry once on collision)
    let confirmationNumber = generateConfirmationNumber();
    const existing = await prisma.eventRegistration.findUnique({ where: { confirmationNumber } });
    if (existing) confirmationNumber = generateConfirmationNumber();

    // Create primary registration
    const registration = await prisma.eventRegistration.create({
      data: {
        eventSlug,
        eventName: resolvedEventName.slice(0, 200),
        firstName: firstName.slice(0, 100),
        lastName: lastName.slice(0, 100),
        email: email.toLowerCase().trim().slice(0, 200),
        whatsapp: whatsapp ? String(whatsapp).slice(0, 50) : null,
        role: role ? String(role).slice(0, 200) : null,
        goal: goal ? String(goal).slice(0, 500) : null,
        referral: referral ? String(referral).slice(0, 200) : null,
        paymentMethod: paymentMethod.slice(0, 50),
        price: priceInt,
        currency: resolvedCurrency,
        status: "pending",
        confirmationNumber,
      },
    });

    await recordAttribution({ kind: "event_registration", refId: registration.id, cookieHeader: req.headers.get("cookie"), headers: req.headers, amountCents: priceInt });

    // Create registrations for additional participants (non-blocking, fire-and-forget)
    const rawExtras = Array.isArray(additionalParticipants) ? additionalParticipants : [];
    const extras: Array<{ firstName: string; lastName: string; email: string }> =
      rawExtras.slice(0, seats - 1); // never more than seats - 1 extra participants
    // Created before checkout, so the payment webhook finds and confirms them.
    if (extras.length > 0) {
      await Promise.all(extras.map(async (p, i) => {
        try {
          let cn = generateConfirmationNumber();
          const dup = await prisma.eventRegistration.findUnique({ where: { confirmationNumber: cn } });
          if (dup) cn = generateConfirmationNumber();
          await prisma.eventRegistration.create({
            data: {
              eventSlug,
              eventName: resolvedEventName.slice(0, 200),
              firstName: String(p.firstName ?? "").slice(0, 100),
              lastName: String(p.lastName ?? "").slice(0, 100),
              email: String(p.email ?? "").toLowerCase().trim().slice(0, 200),
              paymentMethod: paymentMethod.slice(0, 50),
              // This seat's own price (group discount included): finance adds
              // these up, and the full price on every seat overstated a group.
              price: seatPrices(priceInt, seats)[i + 1] ?? priceInt,
              currency: resolvedCurrency,
              status: "pending",
              confirmationNumber: cn,
              notes: groupNote(confirmationNumber, i + 2, seats),
            },
          });
        } catch (e) {
          console.error(`[event-reg/additional-${i}]`, e instanceof Error ? e.message : e);
        }
      }));
    }

    // Non-blocking side effects — newsletter only. Confirmation email fires
    // from the Stripe webhook after payment is confirmed, not here.
    const cleanEmail = email.toLowerCase().trim();
    // Registering for an event is not a newsletter sign-up: an address is
    // only tagged if it already subscribed (anyone can type any address here).
    prisma.newsletterSubscriber.updateMany({
      where: { email: cleanEmail },
      data: { source: `event-register:${eventSlug}` },
    }).catch(() => { /* non-critical */ });

    // A free event needs no checkout: the seats are confirmed now.
    if (priceInt <= 0) {
      // Confirmation emails go out at once, so the same address gets at most
      // three a day, and free registrations site-wide at most 300 a day.
      if (
        // Every address written to counts, the extra seats' too: they are typed
        // by the visitor and would otherwise be mailed without any limit.
        !(await withinMailLimits([cleanEmail, ...extras.map((p) => String(p.email ?? "").toLowerCase().trim())]))
      ) {
        await prisma.eventRegistration.deleteMany({ where: { OR: [{ id: registration.id }, { notes: { startsWith: groupNotePrefix(confirmationNumber) } }], status: "pending" } }).catch(() => {});
        return NextResponse.json({ error: "Too many registrations for this address today. Please try again tomorrow." }, { status: 429 });
      }
      await prisma.eventRegistration.updateMany({
        where: { OR: [{ id: registration.id }, { notes: { startsWith: groupNotePrefix(confirmationNumber) } }], status: "pending" },
        data: { status: "paid" },
      });
      await confirmEventRegistration(registration.id).catch((e) => console.error("[event-reg/free]", e instanceof Error ? e.message : e));
      return NextResponse.json({ ok: true, id: registration.id, confirmationNumber });
    }

    // Stripe checkout, priced from the Event row: seat 1 at the event's price,
    // then the group discounts (lib/events/seat-pricing.ts). Seat 1 used to be
    // a fixed Stripe Price (STRIPE_EVENT_PRICE_ID) whatever the event cost.
    try {
      const baseUrl = (
        process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com"
      ).replace(/\/$/, "");
      const lineItems = eventSeatLineItems(resolvedEventName, priceInt, resolvedCurrency, seats);
      const promo = await resolveCheckoutDiscount({
        lines: [{ key: "events", id: eventSlug, amountCents: seatTotal(lineItems) }],
        recurring: false,
        buyer: { email: cleanEmail },
      });
      const session = await stripe.checkout.sessions.create({
        line_items: lineItems,
        mode: "payment",
        ...(promo.couponId ? { discounts: [{ coupon: promo.couponId }] } : promo.allowPromotionCodes ? { allow_promotion_codes: true } : {}),
        customer_email: cleanEmail,
        // Google Pay is auto-shown in Stripe Checkout when card is enabled and browser supports it
        success_url: `${baseUrl}/events/${eventSlug}/confirmed?conf=${confirmationNumber}`,
        cancel_url: `${baseUrl}/events/${eventSlug}?payment=cancelled&conf=${confirmationNumber}`,
        metadata: {
          ...promo.metadata,
          registrationId: registration.id,
          confirmationNumber,
          eventSlug,
          seats: String(seats),
        },
      });
      // One open checkout per person and event: registering again closes the first.
      await onlyOpenCheckout(`event:${eventSlug}:${cleanEmail}`, session.id);
      return NextResponse.json({ ok: true, id: registration.id, confirmationNumber, checkoutUrl: session.url });
    } catch (stripeErr) {
      // An error, not "ok": the page used to fall back to a one-seat checkout.
      console.error("[event-reg/stripe]", stripeErr instanceof Error ? stripeErr.message : stripeErr);
      return NextResponse.json({ error: "Could not start checkout. Please try again or contact support." }, { status: 502 });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[POST /api/events/register]", msg);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");
    const where = slug ? { eventSlug: slug } : {};
    const rows = await prisma.eventRegistration.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: { id: true, firstName: true, lastName: true, email: true, paymentMethod: true, status: true, createdAt: true, eventName: true, confirmationNumber: true },
    });
    return NextResponse.json({ registrations: rows });
  } catch {
    return NextResponse.json({ registrations: [] });
  }
}
