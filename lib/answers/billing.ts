import { isReversed } from "@/lib/payments/guard";
import type Stripe from "stripe";
import prisma from "@/lib/prisma";
import { ensureAnswersTables } from "./db";
import { hashToken, looksLikeToken } from "./token";
import { runCheck } from "./run";
import type { StoredSummary } from "./types";

// AI Answer Tracker payments. The full report is a one-time Stripe Checkout
// payment with metadata { product: ANSWERS_PRODUCT, checkId }. Called from the
// Stripe webhook (fulfilPaidProducts) on checkout.session.completed and
// async_payment_succeeded; must be idempotent (claim the row once).
export const ANSWERS_PRODUCT = "ai-answers";

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The report's private token, from the success URL we gave Stripe
 * (/tools/ai-answers/r/<token>?paid=1&session_id=...). Only its hash is
 * stored, and the ready email needs the link itself.
 */
export function tokenFromSession(session: Stripe.Checkout.Session): string | null {
  const m = /\/tools\/ai-answers\/r\/([A-Za-z0-9_-]{43})(?:[?#/]|$)/.exec(session.success_url ?? "");
  return m && looksLikeToken(m[1]) ? m[1] : null;
}

/**
 * Checkout paid: claim the draft once (only a `draft` row bought with this
 * very session moves to `paid`), check the amount against the price quoted
 * at checkout, and start the run without waiting for it. Returns true when
 * the report is paid (now or before).
 */
export async function markAnswersPaid(session: Stripe.Checkout.Session): Promise<boolean> {
  if (session.metadata?.product !== ANSWERS_PRODUCT || session.mode !== "payment") return false;
  const id = session.metadata.checkId;
  if (!id || !ID_RE.test(id)) return false;
  if (session.payment_status !== "paid") return false;
  // Refunded before it was ever delivered: the return link must not open it.
  if (await isReversed(session.id)) return false;
  await ensureAnswersTables();

  const row = await prisma.answerCheck.findUnique({ where: { id } });
  if (!row || row.kind !== "full") return false;
  if (row.stripeSessionId !== session.id) {
    console.error("[answers] paid session does not match the report", id, session.id);
    return false;
  }
  if (row.status !== "draft") return true; // already claimed

  const expected = ((row.summary ?? {}) as unknown as StoredSummary).expectedCents;
  const amount = session.amount_total ?? 0;
  if ((session.currency ?? "usd").toLowerCase() !== "usd" || !expected || amount !== expected) {
    console.error("[answers] paid amount does not match", id, { amount, expected, currency: session.currency });
    return false;
  }

  const email = (session.customer_details?.email ?? session.customer_email ?? row.email ?? "").trim().toLowerCase() || null;
  const now = new Date();
  const claimed = await prisma.answerCheck.updateMany({
    where: { id, status: "draft", stripeSessionId: session.id },
    data: { status: "paid", paidAt: now, amountPaid: amount, email, updatedAt: now },
  });
  if (claimed.count !== 1) return true;

  const token = tokenFromSession(session);
  const verified = token && hashToken(token) === row.tokenHash ? token : undefined;
  // Not awaited: Stripe wants a prompt answer. If this process dies first, the
  // results page resumes the run.
  void runCheck(id, { token: verified }).catch((err) => console.error("[answers] paid run", id, err instanceof Error ? err.message : err));
  return true;
}
