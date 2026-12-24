import { SEAT_STATUSES } from "@/lib/events/statuses";
import { isReversed, markReversed } from "@/lib/payments/guard";
import { ensureScholarshipTables } from "@/lib/learn/scholarship/db";
import type Stripe from "stripe";
import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { sendSalesAlertEmail } from "@/lib/resend";

// Refunds and chargebacks (Stripe webhook: charge.refunded,
// charge.dispute.created). Before this, a refunded or disputed payment kept
// everything it had bought.
//
// A FULL refund, or any dispute, of a one-time purchase takes it back:
//   Learning Box track (lifetime), sponsored lifetime place  → access removed
//   store order → "refunded" (its downloads stop working)
//   event seats → "refunded"; appointment → cancelled
//   website scanner report → locked again; Automation Blueprint → "refunded"
// A subscription payment:
//   dispute → the subscription is cancelled now (the usual cancellation
//             handling then removes access)
//   refund  → nothing automatic (often a goodwill gesture): the owner decides
//             in Stripe, and the alert says so.
// A partial refund changes nothing. Every case emails the sales inbox.

type Kind = "refund" | "dispute";

const piOf = (charge: Stripe.Charge) =>
  typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id ?? null;

export async function handleChargeReversal(kind: Kind, charge: Stripe.Charge): Promise<void> {
  if (kind === "refund" && !(charge.refunded || charge.amount_refunded >= charge.amount)) return; // partial refund
  const pi = piOf(charge);
  const done: string[] = [];
  // A product that could not be closed is named in the alert, never passed over.
  const failed = (what: string) => (err: unknown) => {
    console.error(`[refunds] ${what}`, err instanceof Error ? err.message : err);
    done.push(`NOT CLOSED: ${what} could not be updated. Close it by hand in admin.`);
    return { count: 0 };
  };
  let replay = false;

  // A subscription payment (an invoice's charge).
  const invoiceId = (charge as unknown as { invoice?: string | { id: string } | null }).invoice;
  const invId = typeof invoiceId === "string" ? invoiceId : invoiceId?.id ?? null;
  // The subscription whose FIRST payment this was. A monthly gift's first
  // payment is recorded by its checkout, not by its invoice (see below).
  let firstPaymentOf: string | null = null;
  if (invId) {
    const invoice = await stripe.invoices.retrieve(invId);
    const raw = invoice as unknown as { subscription?: string | { id: string } | null; parent?: { subscription_details?: { subscription?: string } } } | null;
    const subId =
      (typeof raw?.subscription === "string" ? raw.subscription : raw?.subscription?.id) ?? raw?.parent?.subscription_details?.subscription ?? null;
    if (subId && (invoice as unknown as { billing_reason?: string }).billing_reason === "subscription_create") firstPaymentOf = subId;
    if (subId && kind === "dispute") {
      // Already ended is fine; any other failure throws, so Stripe sends the
      // event again instead of an alert that says "cancelled" when it is not.
      const sub = await stripe.subscriptions.retrieve(subId);
      if (sub.status !== "canceled") await stripe.subscriptions.cancel(subId);
      done.push(`Subscription ${subId} cancelled (the cancellation removes access).`);
    } else if (subId) {
      done.push(`Subscription ${subId} payment refunded. Access is unchanged: cancel the subscription in Stripe if it should end.`);
    }
  }

  // A one-time checkout.
  const session = pi
    ? (await stripe.checkout.sessions.list({ payment_intent: pi, limit: 1 })).data[0] ?? null
    : null;
  if (session && session.mode === "payment") {
    const sid = session.id;
    // First, so nothing below can be undone by the buyer reopening the link.
    replay = await isReversed(sid);
    await markReversed(sid, kind);
    const tracks = await prisma.trackPurchase.deleteMany({ where: { OR: [{ stripeSessionId: sid }, ...(pi ? [{ stripePaymentIntent: pi }] : [])] } });
    if (tracks.count) done.push(`${tracks.count} track purchase(s) removed (lifetime access ended).`);
    // A scholarship track paid in part: the award's slot is free again.
    await prisma.scholarshipTrack.deleteMany({ where: { stripeSessionId: sid } }).catch(failed("the scholarship's track"));
    const sponsor = await prisma.youthSponsorship.updateMany({ where: { stripeSessionId: sid, status: { not: "refunded" } }, data: { status: "refunded" } }).catch(failed("the youth sponsorship"));
    if (sponsor.count) done.push("Youth sponsorship marked refunded.");
    const orders = await prisma.order.updateMany({ where: { stripeSessionId: sid, status: { in: ["paid", "fulfilled"] } }, data: { status: "refunded" } });
    if (orders.count) done.push("Store order marked refunded (downloads stop).");
    const regs = await prisma.eventRegistration.updateMany({ where: { stripeSessionId: sid, status: { in: SEAT_STATUSES } }, data: { status: "refunded" } });
    if (regs.count) done.push(`${regs.count} event seat(s) marked refunded.`);
    const appts = await prisma.appointment.updateMany({ where: { stripeSessionId: sid, OR: [{ paymentStatus: null }, { paymentStatus: { not: "refunded" } }] }, data: { paymentStatus: "refunded", status: "CANCELLED" } });
    if (appts.count) done.push("Appointment cancelled.");
    const scans = await prisma.scannerLead.updateMany({ where: { stripeSessionId: sid, unlockedAt: { not: null } }, data: { unlockedAt: null, unlockSource: null } });
    if (scans.count) done.push("Website scanner report locked again.");
    const bps = await prisma.blueprint.updateMany({ where: { stripeSessionId: sid, status: { not: "refunded" } }, data: { status: "refunded" } });
    if (bps.count) done.push("Automation Blueprint marked refunded.");
    const answers = await prisma.answerCheck.updateMany({ where: { stripeSessionId: sid, status: { not: "refunded" } }, data: { status: "refunded", updatedAt: new Date() } }).catch(failed("the AI Answer Tracker report"));
    if (answers.count) done.push("AI Answer Tracker report closed.");
    const kits = await prisma.aiPolicy.updateMany({ where: { stripeSessionId: sid, status: { not: "refunded" } }, data: { status: "refunded", updatedAt: new Date() } }).catch(failed("the AI Policy Kit"));
    if (kits.count) done.push("AI Policy Kit closed.");
    const plans = await import("@/lib/calculator/plan").then(async (m) => ({ count: await m.refundPlan(sid) })).catch(failed("the calculator Full Plan"));
    if (plans.count) done.push("Calculator Full Plan ended.");
    const agent = await import("@/lib/agent-ready/service").then((m) => m.refundAgentSession(sid, kind === "dispute" ? charge.amount : charge.amount_refunded));
    if (agent) done.push(agent);
    // A reward for bringing this learner in is still the owner's to decide,
    // now knowing the money went back.
    const learner = session.metadata?.product === "learn-track" ? session.metadata.studentId : null;
    if (learner) {
      const note = `The referred learner's payment was ${kind === "dispute" ? "disputed" : "refunded"}.`;
      const rewards = await prisma.learnReferralReward
        .updateMany({ where: { referredStudentId: learner, status: { in: ["pending", "capped"] }, OR: [{ note: null }, { note: { not: note } }] }, data: { note } })
        .catch(failed("the referral reward's note"));
      if (rewards.count) done.push("The referral reward waiting for your approval now says this payment went back.");
    }
  }

  // Scholarship gifts leave the totals (a renewal is found by its invoice).
  const gifts = await ensureScholarshipTables()
    .then(() => prisma.scholarshipDonation.updateMany({
      where: {
        refundedAt: null,
        OR: [
          ...(session ? [{ stripeSessionId: session.id }] : []),
          ...(invId ? [{ stripeInvoiceId: invId }] : []),
          ...(firstPaymentOf ? [{ stripeSubscriptionId: firstPaymentOf, stage: "first" }] : []),
        ],
      },
      data: { refundedAt: new Date() },
    }));
  if (gifts.count) done.push("Scholarship gift taken off the totals.");

  // Stripe delivered the same refund again and there was nothing left to do.
  if (replay && !done.length) return;

  const amount = `${(charge.amount / 100).toFixed(2)} ${charge.currency.toUpperCase()}`;
  const who = charge.billing_details?.email ?? (session?.customer_details?.email ?? "unknown");
  console.log(`[refunds] ${kind} ${charge.id}: ${done.join(" ") || "no matching purchase"}`);
  await sendSalesAlertEmail(
    kind === "dispute" ? `Chargeback opened: ${amount}` : `Refund: ${amount}`,
    `<p>${kind === "dispute" ? "A customer disputed a payment." : "A payment was fully refunded."}</p>
     <p>Charge ${charge.id} · ${amount} · ${String(who).replace(/[<>&"']/g, "")}</p>
     <ul>${(done.length ? done : ["No purchase on this site matched this payment; nothing was changed."]).map((d) => `<li>${d}</li>`).join("")}</ul>`,
  ).catch((err) => console.error("[refunds] alert email", err instanceof Error ? err.message : err));
}
