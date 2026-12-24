// Stripe implementation of PaymentProvider. The only file in the Learn
// module that talks to Stripe directly.
import { onlyOpenCheckout } from "@/lib/payments/guard";
import type Stripe from "stripe";
import stripe from "@/lib/stripe";
import {
  PLANS,
  type CheckoutRequest,
  type PaymentProvider,
  type PlanDefinition,
  type TeamCheckoutRequest,
  type TrackCheckoutRequest,
  type TrackMonthlyCheckoutRequest,
  type YouthSponsorCheckoutRequest,
} from "./provider";
import { TRACK_MONTHLY_PRODUCT } from "@/lib/learn/track-monthly";
import type { CheckoutDiscountFields } from "./provider";

/** One coupon, or Stripe's code box, never both (Stripe allows one or the other). */
function discountParams(req: CheckoutDiscountFields) {
  if (req.couponId) return { discounts: [{ coupon: req.couponId }] };
  return req.allowPromotionCodes === false ? {} : { allow_promotion_codes: true };
}

// Optional: a pre-created Stripe Price ID for the monthly plan. If absent we
// fall back to inline price_data (PLANS.monthly.amount, $89) so the platform
// works before Stripe products are configured. When set, it must be an $89
// monthly price. The annual plan is no longer sold.
const PRICE_IDS: Record<string, string | undefined> = {
  monthly: process.env.STRIPE_LEARN_MONTHLY_PRICE_ID,
};

/**
 * Creates a Checkout Session on the learner's existing customer when there is
 * one (CheckoutDiscountFields.customerId), else from their email. A customer
 * deleted in Stripe falls back to the email instead of failing the checkout.
 */
async function createSessionFor(params: Stripe.Checkout.SessionCreateParams, who: { customerId?: string | null; email: string }) {
  if (!who.customerId) return stripe.checkout.sessions.create({ ...params, customer_email: who.email });
  try {
    return await stripe.checkout.sessions.create({ ...params, customer: who.customerId });
  } catch (err) {
    if ((err as { code?: string }).code === "resource_missing") return stripe.checkout.sessions.create({ ...params, customer_email: who.email });
    throw err;
  }
}

export const stripeProvider: PaymentProvider = {
  name: "stripe",

  listPlans(): PlanDefinition[] {
    return [PLANS.monthly];
  },

  async createCheckout(req: CheckoutRequest) {
    if (req.plan !== "monthly") throw new Error("Only the monthly plan is sold");
    const plan = PLANS[req.plan];
    const priceId = PRICE_IDS[req.plan];

    const lineItem = priceId
      ? { price: priceId, quantity: 1 }
      : {
          quantity: 1,
          price_data: {
            currency: plan.currency.toLowerCase(),
            unit_amount: plan.amount,
            recurring: { interval: plan.interval },
            product_data: {
              name: `ARFA by TIBLOGICS: All-Access (${plan.label})`,
              description: plan.blurb,
            },
          },
        };

    const session = await createSessionFor({
      mode: "subscription",
      line_items: [lineItem as never],
      // A promotion or referral coupon replaces the promotion-code box.
      ...discountParams(req),
      success_url: req.successUrl,
      cancel_url: req.cancelUrl,
      // studentId is the join key the webhook uses to attach the subscription.
      client_reference_id: req.studentId,
      metadata: {
        ...req.promoMetadata,
        studentId: req.studentId,
        plan: req.plan,
        product: "learn",
        ...(req.returnTrack ? { returnTrack: req.returnTrack } : {}),
      },
      subscription_data: {
        metadata: { studentId: req.studentId, plan: req.plan, product: "learn" },
      },
    }, req);

    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    await onlyOpenCheckout(`learn:${req.studentId}`, session.id);
    return { url: session.url };
  },

  async createTrackMonthlyCheckout(req: TrackMonthlyCheckoutRequest) {
    const metadata: Record<string, string> = { product: TRACK_MONTHLY_PRODUCT, studentId: req.studentId, trackId: req.trackId, trackSlug: req.trackSlug };
    if (req.siblingDiscountPct) metadata.siblingDiscountPct = String(req.siblingDiscountPct);
    const session = await createSessionFor({
      mode: "subscription",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: req.currency.toLowerCase(),
            unit_amount: req.amount,
            recurring: { interval: "month" },
            product_data: {
              name: `ARFA by TIBLOGICS: ${req.trackTitle} (monthly)`,
              description: `This track, its assessments and certificate. Cancel anytime.${req.siblingDiscountPct ? ` Sibling discount: ${req.siblingDiscountPct}% off.` : ""}`,
            },
          },
        },
      ],
      ...discountParams(req),
      success_url: req.successUrl,
      cancel_url: req.cancelUrl,
      client_reference_id: req.studentId,
      metadata: { ...req.promoMetadata, ...metadata },
      subscription_data: { metadata },
    }, req);
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    // Same key as the one-time purchase of this track (createTrackCheckout):
    // the two ways of buying one track cannot both be open and both be paid.
    await onlyOpenCheckout(`track:${req.studentId}:${req.trackId}`, session.id);
    return { url: session.url };
  },

  async createYouthSponsorCheckout(req: YouthSponsorCheckoutRequest) {
    // The webhook and the success URL fulfil it from these (idempotent).
    const metadata: Record<string, string> = { product: "youth-sponsor", sponsorshipId: req.sponsorshipId, trackId: req.trackId, trackSlug: req.trackSlug, plan: req.plan };
    if (req.siblingDiscountPct) metadata.siblingDiscountPct = String(req.siblingDiscountPct);
    const monthly = req.plan === "monthly";
    const sibling = req.siblingDiscountPct ? ` Sibling discount: ${req.siblingDiscountPct}% off.` : "";
    const session = await stripe.checkout.sessions.create({
      mode: monthly ? "subscription" : "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: req.currency.toLowerCase(),
            unit_amount: req.amount,
            ...(monthly ? { recurring: { interval: "month" as const } } : {}),
            product_data: {
              name: `ARFA by TIBLOGICS: sponsored place in ${req.trackTitle}${monthly ? " (monthly)" : ""}`,
              description: `${monthly ? "Monthly, cancel anytime." : "One-time payment. Lifetime access for the young person."}${sibling}`,
            },
          },
        },
      ],
      customer_email: req.sponsorEmail,
      success_url: req.successUrl,
      cancel_url: req.cancelUrl,
      client_reference_id: req.sponsorshipId,
      metadata,
      ...(monthly ? { subscription_data: { metadata } } : { payment_intent_data: { metadata } }),
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    return { url: session.url, sessionId: session.id };
  },

  async createTrackCheckout(req: TrackCheckoutRequest) {
    const metadata: Record<string, string> = { product: "learn-track", studentId: req.studentId, trackId: req.trackId };
    // A scholarship price is final: no promotion code on top of it.
    if (req.siblingDiscountPct) metadata.siblingDiscountPct = String(req.siblingDiscountPct);
    if (req.scholarship) Object.assign(metadata, { scholarshipId: req.scholarship.id, scholarshipCode: req.scholarship.code, listCents: String(req.scholarship.listCents) });
    // Scholarship with its coupon: the full price, and Stripe shows the
    // scholarship as a discount line (the saving) and the total owed.
    const scholarshipCoupon = req.scholarship?.couponId ?? null;
    const session = await createSessionFor({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: req.currency.toLowerCase(),
            unit_amount: scholarshipCoupon ? req.scholarship!.listCents : req.amount,
            product_data: {
              name: `ARFA by TIBLOGICS: ${req.trackTitle}`,
              description: req.scholarship?.description ?? `One-time payment. Lifetime access to this track.${req.siblingDiscountPct ? ` Sibling discount: ${req.siblingDiscountPct}% off.` : ""}`,
            },
          },
        },
      ],
      ...(req.scholarship ? (scholarshipCoupon ? { discounts: [{ coupon: scholarshipCoupon }] } : {}) : discountParams(req)),
      success_url: req.successUrl,
      cancel_url: req.cancelUrl,
      client_reference_id: req.studentId,
      // The webhook creates the TrackPurchase from these.
      metadata: { ...req.promoMetadata, ...metadata },
      payment_intent_data: { metadata },
    }, req);
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    await onlyOpenCheckout(req.scholarship ? `scholarship:${req.scholarship.id}` : `track:${req.studentId}:${req.trackId}`, session.id);
    return { url: session.url };
  },

  // ── Team plans ──────────────────────────────────────────────────────────
  // STRIPE_LEARN_TEAM_PRICE_ID (optional): a monthly per-seat Price for the
  // base band. Without it (and always for a volume band, which a single
  // Price cannot express) the seat price is sent inline.
  async createTeamCheckout(req: TeamCheckoutRequest) {
    const metadata = { product: "learn-team", teamId: req.teamId, ownerStudentId: req.ownerStudentId };
    const priceId = req.volumeBand ? undefined : process.env.STRIPE_LEARN_TEAM_PRICE_ID;
    const lineItem = priceId
      ? { price: priceId, quantity: req.seats }
      : {
          quantity: req.seats,
          price_data: {
            currency: req.currency.toLowerCase(),
            unit_amount: req.seatPriceCents,
            recurring: { interval: "month" as const },
            product_data: {
              name: "ARFA by TIBLOGICS: Team seat",
              description: "One seat, every track. Billed monthly per seat.",
            },
          },
        };
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [lineItem as never],
      customer_email: req.email,
      ...discountParams(req),
      success_url: req.successUrl,
      cancel_url: req.cancelUrl,
      client_reference_id: req.ownerStudentId,
      metadata: { ...req.promoMetadata, ...metadata },
      subscription_data: { metadata },
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    return { url: session.url, sessionId: session.id };
  },

  async updateTeamSeats(subscriptionId: string, seats: number) {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    const item = sub.items?.data?.[0];
    if (!item) throw new Error("Team subscription has no item");
    // Added seats are charged now (pro rata), and the change fails if that
    // payment fails: they used to be granted at once and only invoiced at the
    // next renewal, so seats added then cancelled were never paid for.
    const adding = seats > (item.quantity ?? 0);
    await stripe.subscriptions.update(subscriptionId, {
      items: [{ id: item.id, quantity: seats }],
      ...(adding ? { proration_behavior: "always_invoice" as const, payment_behavior: "error_if_incomplete" as const } : {}),
    });
  },

  async updateTeamSeatPrice(subscriptionId: string, seatPriceCents: number, currency: string) {
    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    const item = sub.items?.data?.[0];
    if (!item) throw new Error("Team subscription has no item");
    // Only a subscription on the fixed Stripe price is left alone. A volume
    // band is always checked out with price_data (createTeamCheckout), even
    // when STRIPE_LEARN_TEAM_PRICE_ID is set; returning early for every
    // subscription whenever that secret existed let an owner buy 51 seats at
    // the band price, drop to 2 and keep paying the band price in Stripe.
    if (process.env.STRIPE_LEARN_TEAM_PRICE_ID && item.price?.id === process.env.STRIPE_LEARN_TEAM_PRICE_ID) return;
    const product = typeof item.price?.product === "string" ? item.price.product : item.price?.product?.id;
    if (!product) throw new Error("Team subscription item has no product");
    await stripe.subscriptions.update(subscriptionId, {
      items: [
        {
          id: item.id,
          quantity: item.quantity ?? 1,
          price_data: { currency: currency.toLowerCase(), unit_amount: seatPriceCents, recurring: { interval: "month" }, product },
        },
      ],
      proration_behavior: "none",
    });
  },

  async createBillingPortal(customerId: string, returnUrl: string) {
    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });
    return { url: portal.url };
  },
};

export default stripeProvider;
