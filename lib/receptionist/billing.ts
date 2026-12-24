import { sendOrRetry } from "@/lib/mail/retry";
import { alertDuplicatePayment } from "@/lib/payments/sale-alert";
import type Stripe from "stripe";
import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { ensureReceptionistTables } from "./db";
import { chatLink, embedCode, LIVE_STATUSES } from "./config";
import { sendLiveEmail } from "./email";

// Instant AI Receptionist payments: a monthly Stripe subscription with
// metadata { product: RECEPTIONIST_PRODUCT, botId } on both the Checkout
// Session and the subscription (subscription_data.metadata). Called from the
// Stripe webhook; both must be idempotent.
export const RECEPTIONIST_PRODUCT = "ai-receptionist";

const ENDED = new Set(["canceled", "unpaid", "incomplete_expired"]);

function periodEnd(sub: Stripe.Subscription): Date | null {
  const unix =
    (sub as unknown as { current_period_end?: number }).current_period_end ??
    (sub.items?.data?.[0] as unknown as { current_period_end?: number } | undefined)?.current_period_end;
  return unix ? new Date(unix * 1000) : null;
}

const customerOf = (sub: Stripe.Subscription) => (typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null);

/**
 * Writes the subscription's state onto the bot. The status always comes from
 * the subscription itself, so a replayed or out-of-order event converges on
 * what Stripe says now. The first time the bot goes live, the owner gets the
 * embed code (one conditional update decides who sends it).
 */
async function apply(botId: string, sub: Stripe.Subscription): Promise<void> {
  await ensureReceptionistTables();
  const bot = await prisma.receptionistBot.findUnique({ where: { id: botId } });
  if (!bot) return;

  // An older subscription (an abandoned or replaced one) never overrides a
  // different one that is paid up.
  if (bot.stripeSubscriptionId && bot.stripeSubscriptionId !== sub.id && LIVE_STATUSES.has(bot.subscriptionStatus ?? "")) {
    if (sub.status === "active") await alertDuplicatePayment(sub.id, "AI Receptionist subscription", bot.stripeSubscriptionId);
    return;
  }

  const live = LIVE_STATUSES.has(sub.status);
  const plan = live ? "live" : ENDED.has(sub.status) ? "demo" : bot.plan;
  await prisma.receptionistBot.update({
    where: { id: botId },
    data: {
      plan,
      subscriptionStatus: sub.status,
      stripeSubscriptionId: sub.id,
      stripeCustomerId: customerOf(sub) ?? bot.stripeCustomerId,
      currentPeriodEnd: periodEnd(sub),
      updatedAt: new Date(),
    },
  });

  if (!live) return;
  const first = await prisma.receptionistBot.updateMany({ where: { id: botId, activatedAt: null }, data: { activatedAt: new Date() } });
  if (first.count === 0) return;

  let to = bot.ownerEmail;
  const customer = customerOf(sub);
  if (!to && customer && process.env.STRIPE_SECRET_KEY) {
    try {
      const c = await stripe.customers.retrieve(customer);
      if (!("deleted" in c && c.deleted) && c.email) {
        to = c.email.toLowerCase().slice(0, 200);
        await prisma.receptionistBot.update({ where: { id: botId }, data: { ownerEmail: to } });
      }
    } catch (err) {
      console.error("[receptionist/billing] customer lookup failed", botId, err instanceof Error ? err.message : err);
    }
  }
  if (to) {
    // Tried again by the hourly job if the mail server is down (lib/mail/retry.ts).
    await sendOrRetry("receptionist", botId).catch((err) => console.error("[receptionist/billing] live email failed", botId, err instanceof Error ? err.message : err));
  }
}

/** "Your receptionist is live", with the code for their site, while it is. */
export async function sendLive(botId: string): Promise<void> {
  const bot = await prisma.receptionistBot.findUnique({ where: { id: botId } });
  if (bot?.plan !== "live" || !bot.ownerEmail) return;
  await sendLiveEmail({
    to: bot.ownerEmail,
    locale: bot.locale === "fr" ? "fr" : "en",
    business: bot.businessName ?? "",
    domain: bot.domain,
    embed: embedCode(bot.publicId),
    link: chatLink(bot.publicId),
  });
}

/** checkout.session.completed (mode "subscription"): switch the bot to live. */
export async function activateReceptionist(botId: string, sub: Stripe.Subscription): Promise<void> {
  if (typeof botId !== "string" || botId.length > 64) return;
  await apply(botId, sub);
}

/** customer.subscription.created/updated/deleted: keep plan and status in step. */
export async function syncReceptionistSubscription(sub: Stripe.Subscription): Promise<void> {
  await ensureReceptionistTables();
  const bySub = await prisma.receptionistBot.findUnique({ where: { stripeSubscriptionId: sub.id }, select: { id: true } });
  const botId = bySub?.id ?? (typeof sub.metadata?.botId === "string" ? sub.metadata.botId : null);
  if (!botId) return;
  await apply(botId, sub);
}
