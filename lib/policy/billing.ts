import type Stripe from "stripe";

// AI Policy & Team Readiness Kit payments: a one-time Stripe Checkout payment
// with metadata { product: POLICY_PRODUCT, policyId }. Called from the Stripe
// webhook (fulfilPaidProducts); must be idempotent (claim the row once).
export const POLICY_PRODUCT = "ai-policy";

export async function markPolicyPaid(session: Stripe.Checkout.Session): Promise<void> {
  void session; // implemented in this file by the Policy Kit work
}
