import { isReversed } from "@/lib/payments/guard";
import type Stripe from "stripe";
import prisma from "@/lib/prisma";
import { ensurePolicyTables } from "./db";
import { policyPrice } from "./config";
import { startPolicyGeneration } from "./generate";
import { tokenFromUrl } from "./token";

// AI Policy & Team Readiness Kit payments: a one-time Stripe Checkout payment
// with metadata { product: POLICY_PRODUCT, policyId }. Called from the Stripe
// webhook (fulfilPaidProducts); must be idempotent (claim the row once).
export const POLICY_PRODUCT = "ai-policy";

/**
 * Checkout paid: move the preview to "paid" in one conditional update (so a
 * retried webhook does nothing), then start writing without waiting for it.
 * The amount is checked against the configured price; checkout offers no
 * discounts, so anything else is refused and logged.
 */
export async function markPolicyPaid(session: Stripe.Checkout.Session): Promise<void> {
  const policyId = session.metadata?.policyId;
  if (session.metadata?.product !== POLICY_PRODUCT || !policyId || typeof policyId !== "string" || policyId.length > 64) return;
  if (session.mode !== "payment" || session.payment_status !== "paid") return;
  // Refunded before it was ever delivered: the return link must not open it.
  if (await isReversed(session.id)) return;

  // The price quoted at checkout (metadata set by our server), else today's price.
  const quoted = Number(session.metadata?.priceCents);
  const price = Number.isInteger(quoted) && quoted >= 100 ? quoted : policyPrice();
  if (!price || session.amount_total !== price || (session.currency ?? "").toLowerCase() !== "usd") {
    console.error("[policy] paid amount does not match the price; not fulfilled", {
      policyId,
      session: session.id,
      amount: session.amount_total,
      currency: session.currency,
      price,
    });
    return;
  }

  await ensurePolicyTables();
  const now = new Date();
  const data = { status: "paid", paidAt: now, updatedAt: now, amountPaid: session.amount_total, error: null, attempts: 0 };
  let claimed;
  try {
    claimed = await prisma.aiPolicy.updateMany({ where: { id: policyId, status: "preview" }, data: { ...data, stripeSessionId: session.id } });
  } catch {
    // stripeSessionId is unique; it can only clash with itself. Never leave a
    // paying customer with nothing over it.
    claimed = await prisma.aiPolicy.updateMany({ where: { id: policyId, status: "preview" }, data });
  }
  if (claimed.count === 0) return;

  // The token rides in the Checkout return URL; the ready email needs it.
  const token = tokenFromUrl(session.success_url);
  await startPolicyGeneration(policyId, token).catch((err) => console.error("[policy] first generation", policyId, err instanceof Error ? err.message : err));
}
