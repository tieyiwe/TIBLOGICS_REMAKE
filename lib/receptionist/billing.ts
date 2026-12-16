import type Stripe from "stripe";

// Instant AI Receptionist payments: a monthly Stripe subscription with
// metadata { product: RECEPTIONIST_PRODUCT, botId } on both the Checkout
// Session and the subscription (subscription_data.metadata). Called from the
// Stripe webhook; both must be idempotent.
export const RECEPTIONIST_PRODUCT = "ai-receptionist";

/** checkout.session.completed (mode "subscription"): switch the bot to live. */
export async function activateReceptionist(botId: string, sub: Stripe.Subscription): Promise<void> {
  void botId;
  void sub; // implemented in this file by the Receptionist work
}

/** customer.subscription.created/updated/deleted: keep plan and status in step. */
export async function syncReceptionistSubscription(sub: Stripe.Subscription): Promise<void> {
  void sub; // implemented in this file by the Receptionist work
}
