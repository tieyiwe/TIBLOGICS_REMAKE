import type Stripe from "stripe";

// AI Answer Tracker payments. The full report is a one-time Stripe Checkout
// payment with metadata { product: ANSWERS_PRODUCT, checkId }. Called from the
// Stripe webhook (fulfilPaidProducts) on checkout.session.completed and
// async_payment_succeeded; must be idempotent (claim the row once).
export const ANSWERS_PRODUCT = "ai-answers";

export async function markAnswersPaid(session: Stripe.Checkout.Session): Promise<void> {
  void session; // implemented in this file by the Answer Tracker work
}
