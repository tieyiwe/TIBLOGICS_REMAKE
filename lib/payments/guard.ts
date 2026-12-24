import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";

// Two small records that keep one payment meaning one purchase.
//
//   ReversedPayment  a refunded or disputed Checkout Session. Stripe keeps
//                    payment_status "paid" on it for ever, so every path that
//                    turns a paid session into access asks isReversed() first:
//                    without it, reopening the old success link (or a late
//                    webhook retry) gave a refunded purchase back.
//   OpenCheckout     the latest open Checkout Session per thing being bought.
//                    Opening another one expires the earlier, so two tabs or
//                    a double click cannot both be paid.
//
// Created at runtime like the project's other tables; the statements match
// prisma/schema.prisma. Keep the two in step.

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "ReversedPayment" (
    "sessionId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReversedPayment_pkey" PRIMARY KEY ("sessionId")
  )`,
  `CREATE TABLE IF NOT EXISTS "OpenCheckout" (
    "key" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OpenCheckout_pkey" PRIMARY KEY ("key")
  )`,
];

let ready: Promise<void> | null = null;
export function ensurePaymentGuardTables(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}

export async function markReversed(sessionId: string, kind: string): Promise<void> {
  await ensurePaymentGuardTables();
  await prisma.$executeRaw`INSERT INTO "ReversedPayment" ("sessionId", "kind") VALUES (${sessionId}, ${kind}) ON CONFLICT DO NOTHING`;
}

/** Refunded or disputed. Throws on a database error: callers must not open access on a guess. */
export async function isReversed(sessionId: string): Promise<boolean> {
  await ensurePaymentGuardTables();
  return (await prisma.reversedPayment.count({ where: { sessionId } })) > 0;
}

/**
 * Refunded for good: staff cannot reopen what it paid for. A dispute is
 * different: it can be won or withdrawn, and then the customer has paid.
 */
export async function isRefunded(sessionId: string | null | undefined): Promise<boolean> {
  if (!sessionId) return false;
  await ensurePaymentGuardTables();
  const mark = await prisma.reversedPayment.findUnique({ where: { sessionId }, select: { kind: true } });
  return !!mark && mark.kind !== "dispute";
}

/**
 * Remembers the checkout just opened for `key` and expires the one before it.
 * Never throws: a checkout that could not be registered still works.
 */
export async function onlyOpenCheckout(key: string, sessionId: string): Promise<void> {
  try {
    await ensurePaymentGuardTables();
    const before = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
      const row = await tx.openCheckout.findUnique({ where: { key } });
      await tx.openCheckout.upsert({ where: { key }, create: { key, sessionId }, update: { sessionId, createdAt: new Date() } });
      return row?.sessionId ?? null;
    });
    // Already paid or expired: Stripe refuses, which is fine.
    if (before && before !== sessionId) await stripe.checkout.sessions.expire(before).catch(() => {});
  } catch (err) {
    console.error("[payments/guard] open checkout", err instanceof Error ? err.message : err);
  }
}
