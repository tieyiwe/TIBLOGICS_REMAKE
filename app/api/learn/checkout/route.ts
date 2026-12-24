import { clientIp } from "@/lib/client-ip";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import payments from "@/lib/payments";
import prisma from "@/lib/prisma";
import { canAccessTrack, getAccess, requireStudent, youthLocked } from "@/lib/learn/session";
import { trackMonthlyCents } from "@/lib/learn/track-monthly";
import { checkRateLimit } from "@/lib/require-admin";
import { getT } from "@/lib/i18n/server";
import { ensureLearnEditColumns } from "@/lib/learn/admin/columns";
import { TRACK_CURRENCY, trackPriceCents } from "@/lib/learn/pricing";
import { PLANS } from "@/lib/payments/provider";
import { recordAttribution } from "@/lib/growth/attribution";
import { referralCouponFor } from "@/lib/learn/referrals/service";
import { resolveCheckoutDiscount } from "@/lib/promotions/service";
import { promoCheckoutError } from "@/lib/promotions/http";
import { joinPath } from "@/lib/learn/join/choice";
import { isYouthSlug, YOUTH_SIBLING_DISCOUNT_PCT } from "@/lib/learn/youth";
import { getYouthProfile, hasYouthSibling, youthGate } from "@/lib/learn/youth-account";
import { youthTrackIds } from "@/lib/learn/track-subscriptions";
import { isOwnerStudent } from "@/lib/learn/owner";
import { learnerStripeCustomer } from "@/lib/learn/billing-customer";

/**
 * AI-Empowered Youth (lib/learn/youth.ts): a lane is sold only to a learner
 * who gave a birth year and a parent email (/learn/youth). Returns the 409
 * that sends them there, or null.
 */
async function youthSetupRequired(studentId: string, slug: string, buy: "track" | "monthly", from: string | undefined, t: (k: string) => string) {
  if (!isYouthSlug(slug)) return null;
  if (youthGate(await getYouthProfile(studentId)) !== "setup" || (await isOwnerStudent(studentId))) return null;
  const setup = `/learn/youth?lane=${slug}&buy=${buy}${from === "join" ? "&from=join" : ""}`;
  return NextResponse.json({ error: t("learn.youth.err.setupFirst"), code: "youth_profile", setup }, { status: 409 });
}

/** Another child of the same parent already in the program: 25% off, server side only. */
async function siblingPct(studentId: string, slug: string): Promise<number> {
  if (!isYouthSlug(slug)) return 0;
  return (await hasYouthSibling(studentId, await youthTrackIds())) ? YOUTH_SIBLING_DISCOUNT_PCT : 0;
}
const applyPct = (cents: number, pct: number) => (pct > 0 ? Math.round((cents * (100 - pct)) / 100) : cents);

// Slugs become part of a redirect URL; an unvalidated value here would be an
// open-redirect vector, so they are constrained to a slug shape.
const Slug = z.string().trim().regex(/^[a-z0-9-]{1,64}$/, "Invalid track");

// Two products:
//   { plan: "monthly", track? }  all tracks, monthly subscription
//                                (track = where checkout returns them)
//   { trackSlug }                one track, one payment, lifetime access
// The annual plan is no longer sold.
// promoCode: a code typed in our field (lib/promotions). Checked again here;
// an invalid one is refused with a 400 rather than silently dropped.
const PromoCode = z.string().trim().max(40).optional();
// from: "join" = the one-page join flow (/arfa/join): a cancelled
// payment goes back there with the choice preselected. An enum, never a URL.
const From = z.enum(["join"]).optional();
const Body = z.union([
  z.object({ trackSlug: Slug, promoCode: PromoCode, from: From }),
  z.object({ plan: z.literal("monthly"), track: Slug.optional(), promoCode: PromoCode, from: From }),
]);

// Stripe's success_url: the confirm route reads the session back, opens the
// access at once (the webhook does the same; both idempotent) and lands the
// learner in their track or dashboard with the "You're in" welcome.
const CONFIRM = "/api/learn/checkout/confirm?session_id={CHECKOUT_SESSION_ID}";

const SITE = (
  process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com"
).replace(/\/$/, "");

export async function POST(req: NextRequest) {
  const t = await getT();
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`learn-checkout:${ip}`, 10, 60_000))) {
    return NextResponse.json({ error: t("learn.api.tooMany") }, { status: 429 });
  }

  const { error, student } = await requireStudent();
  if (error) return error;

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: t("learn.api.invalidPlan") }, { status: 400 });

  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: t("learn.api.paymentsOff") }, { status: 503 });
  }

  // A child waiting for the parent's OK, or turned off by the parent, opens
  // nothing whatever they hold (lib/learn/session.ts), so nothing is sold to
  // them: it would be money for no access. The one exception is the youth
  // lane itself while waiting (bought now, held, opened by the parent's OK).
  const locked = await getAccess(student.id);
  if (youthLocked(locked)) {
    const slug = "trackSlug" in parsed.data ? parsed.data.trackSlug : trackMonthlyCents(parsed.data.track) != null ? parsed.data.track : undefined;
    if (locked.youthGate !== "pending" || !slug || !isYouthSlug(slug)) {
      return NextResponse.json({ error: t("learn.youth.err.waitParent"), code: "youth_profile", setup: "/learn/youth" }, { status: 409 });
    }
  }

  try {
    // ── One track, one payment ──────────────────────────────────────────
    if ("trackSlug" in parsed.data) {
      const slug = parsed.data.trackSlug;
      await ensureLearnEditColumns().catch(() => {});
      const track = await prisma.learnTrack.findUnique({
        where: { slug },
        select: { id: true, slug: true, title: true, level: true, status: true, priceCents: true },
      });
      if (!track || track.status !== "live") {
        return NextResponse.json({ error: t("learn.api.trackNotForSale") }, { status: 404 });
      }
      const access = await getAccess(student.id);
      // A youth lane held but locked (waiting for a parent) is still owned.
      if (access.purchased.includes(track.id) || access.youthHeld.includes(track.id)) {
        return NextResponse.json({ error: t("learn.api.alreadyOwned"), code: "already_owned" }, { status: 409 });
      }
      const setup = await youthSetupRequired(student.id, track.slug, "track", parsed.data.from, t);
      if (setup) return setup;
      // Price from the server only (sibling discount included).
      const sibling = await siblingPct(student.id, track.slug);
      const amount = applyPct(trackPriceCents(track.level, track.priceCents), sibling);
      // One discount: a typed code, else an automatic sale, else the
      // referral welcome coupon (claimed only when it is the one used).
      const discount = await resolveCheckoutDiscount({
        lines: [{ key: "tracks", id: track.id, amountCents: amount }],
        recurring: false,
        code: parsed.data.promoCode,
        buyer: { studentId: student.id, email: student.email },
        referral: () => referralCouponFor(student.id),
      });
      const { url } = await payments.createTrackCheckout({
        studentId: student.id,
        email: student.email,
        customerId: await learnerStripeCustomer(student.id),
        couponId: discount.couponId,
        allowPromotionCodes: discount.allowPromotionCodes,
        promoMetadata: discount.metadata,
        trackId: track.id,
        trackTitle: track.title,
        amount,
        siblingDiscountPct: sibling || undefined,
        currency: TRACK_CURRENCY,
        successUrl: `${SITE}${CONFIRM}`,
        cancelUrl:
          parsed.data.from === "join"
            ? `${SITE}${joinPath({ kind: "track", slug: track.slug })}&checkout=cancelled`
            : `${SITE}/learn/subscribe?track=${track.slug}&checkout=cancelled`,
      });
      // Growth attribution; paid status is resolved from TrackPurchase at report time.
      await recordAttribution({ kind: "track_checkout", refId: `${student.id}:${track.id}`, cookieHeader: req.headers.get("cookie"), headers: req.headers, amountCents: amount - discount.discountCents });
      return NextResponse.json({ url });
    }

    // ── One track on its own monthly plan (lib/learn/track-monthly.ts) ──
    // A monthly choice made from such a track buys that track's plan.
    const ownMonthly = trackMonthlyCents(parsed.data.track);
    if (ownMonthly != null && parsed.data.track) {
      const slug = parsed.data.track;
      const track = await prisma.learnTrack.findUnique({ where: { slug }, select: { id: true, slug: true, title: true, status: true } });
      if (!track || track.status !== "live") {
        return NextResponse.json({ error: t("learn.api.trackNotForSale") }, { status: 404 });
      }
      const access = await getAccess(student.id);
      if (canAccessTrack(access, track.id) || access.youthHeld.includes(track.id)) {
        return NextResponse.json({ error: t("learn.api.alreadyOwned"), code: "already_owned" }, { status: 409 });
      }
      const setup = await youthSetupRequired(student.id, track.slug, "monthly", parsed.data.from, t);
      if (setup) return setup;
      const sibling = await siblingPct(student.id, track.slug);
      const monthlyCents = applyPct(ownMonthly, sibling);
      const discount = await resolveCheckoutDiscount({
        lines: [{ key: "tracks", id: track.id, amountCents: monthlyCents }],
        recurring: true,
        code: parsed.data.promoCode,
        buyer: { studentId: student.id, email: student.email },
        referral: () => referralCouponFor(student.id),
      });
      const { url } = await payments.createTrackMonthlyCheckout({
        studentId: student.id,
        email: student.email,
        customerId: await learnerStripeCustomer(student.id),
        couponId: discount.couponId,
        allowPromotionCodes: discount.allowPromotionCodes,
        promoMetadata: discount.metadata,
        trackId: track.id,
        trackSlug: track.slug,
        trackTitle: track.title,
        amount: monthlyCents,
        siblingDiscountPct: sibling || undefined,
        currency: TRACK_CURRENCY,
        successUrl: `${SITE}${CONFIRM}`,
        cancelUrl:
          parsed.data.from === "join"
            ? `${SITE}${joinPath({ kind: "monthly", track: track.slug })}&checkout=cancelled`
            : `${SITE}/learn/subscribe?track=${track.slug}&checkout=cancelled`,
      });
      await recordAttribution({ kind: "learn_subscription_checkout", refId: student.id, cookieHeader: req.headers.get("cookie"), headers: req.headers, amountCents: monthlyCents - discount.discountCents });
      return NextResponse.json({ url });
    }

    // ── All tracks, monthly ─────────────────────────────────────────────
    // One all-tracks subscription per learner: a second one would be billed
    // on top (and the two would overwrite each other's status). A learner
    // whose card is failing updates it in the billing portal instead.
    const current = await prisma.learnSubscription
      .findUnique({ where: { studentId: student.id }, select: { status: true, stripeSubscriptionId: true } })
      .catch(() => null);
    if (current?.stripeSubscriptionId && (current.status === "active" || current.status === "trialing")) {
      return NextResponse.json({ error: t("learn.api.alreadySubscribed"), code: "already_subscribed" }, { status: 409 });
    }
    if (current?.stripeSubscriptionId && current.status === "past_due") {
      return NextResponse.json({ error: t("learn.api.subscriptionPastDue"), code: "past_due" }, { status: 409 });
    }
    const discount = await resolveCheckoutDiscount({
      lines: [{ key: "arfa_monthly", id: "monthly", amountCents: PLANS.monthly.amount }],
      recurring: true,
      code: parsed.data.promoCode,
      buyer: { studentId: student.id, email: student.email },
      referral: () => referralCouponFor(student.id),
    });
    const { url } = await payments.createCheckout({
      plan: "monthly",
      studentId: student.id,
      email: student.email,
      customerId: await learnerStripeCustomer(student.id),
      couponId: discount.couponId,
      allowPromotionCodes: discount.allowPromotionCodes,
      promoMetadata: discount.metadata,
      returnTrack: parsed.data.track ?? null,
      successUrl: `${SITE}${CONFIRM}`,
      cancelUrl:
        parsed.data.from === "join"
          ? `${SITE}${joinPath({ kind: "monthly", track: parsed.data.track ?? null })}&checkout=cancelled`
          : `${SITE}/arfa?checkout=cancelled`,
    });
    await recordAttribution({ kind: "learn_subscription_checkout", refId: student.id, cookieHeader: req.headers.get("cookie"), headers: req.headers, amountCents: PLANS.monthly.amount - discount.discountCents });
    return NextResponse.json({ url });
  } catch (err) {
    const promoErr = promoCheckoutError(t, err);
    if (promoErr) return promoErr;
    // Any signed-up learner can reach this, and a Stripe error names our price
    // ids and key mode. Log the detail, hand back a fixed message.
    console.error("[POST /api/learn/checkout]", err);
    return NextResponse.json(
      { error: t("learn.api.checkoutFailed") },
      { status: 500 },
    );
  }
}
