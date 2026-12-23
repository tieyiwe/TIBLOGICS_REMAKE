import { alertDuplicatePayment } from "@/lib/payments/sale-alert";
import type Stripe from "stripe";
import prisma from "@/lib/prisma";
import { ensureToolkitTables } from "./db";
import type { ToolkitPlan } from "./config";

// Stripe → ToolkitSubscription. Called from the webhook only.

function mapStatus(raw: Stripe.Subscription.Status): string {
  if (raw === "active" || raw === "trialing") return raw;
  if (raw === "canceled" || raw === "unpaid" || raw === "incomplete_expired") return "canceled";
  return "past_due";
}

export async function upsertToolkitSubscription(sub: Stripe.Subscription, studentIdArg?: string) {
  const studentId = studentIdArg ?? sub.metadata?.studentId;
  if (!studentId) return;
  // First payment not settled yet: nothing is granted (it used to map to
  // past_due, which counts as paid access).
  if (sub.status === "incomplete") return;
  await ensureToolkitTables();
  const plan: ToolkitPlan = sub.metadata?.plan === "guard" ? "guard" : "toolkit";
  const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end;
  const data = {
    plan,
    status: mapStatus(sub.status),
    stripeSubscriptionId: sub.id,
    stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
    cancelAtPeriodEnd: !!sub.cancel_at_period_end,
  };
  // A later event for an older, replaced subscription must not overwrite the
  // current one: only the row that holds this subscription id, or a row with
  // no live subscription, is updated.
  const existing = await prisma.toolkitSubscription.findUnique({ where: { studentId } });
  if (existing?.stripeSubscriptionId && existing.stripeSubscriptionId !== sub.id && ["active", "trialing", "past_due"].includes(existing.status)) {
    if (sub.status === "active") await alertDuplicatePayment(sub.id, "Toolkit Live subscription", existing.stripeSubscriptionId);
    return;
  }
  // Seven days from the first failed renewal. Stripe has already moved the
  // period a month ahead by then, so it cannot be counted from period end.
  const graceUntil =
    data.status !== "past_due"
      ? null
      : existing?.status === "past_due" && existing.stripeSubscriptionId === sub.id && existing.graceUntil
        ? existing.graceUntil
        : new Date(Date.now() + 7 * 86_400_000);
  await prisma.toolkitSubscription.upsert({ where: { studentId }, create: { studentId, ...data, graceUntil }, update: { ...data, graceUntil } });
}
