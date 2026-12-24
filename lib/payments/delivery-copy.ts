import { randomBytes } from "crypto";
import prisma from "@/lib/prisma";

// A copy of every paid delivery email (AI Agent Readiness report or fix
// kit, website scanner full report): who it went to, when, in which
// language, the email exactly as sent and links to regenerate its
// attachments. Admin > Tools > Paid deliveries reads it, so a buyer who lost
// the email (or never got it) can be found and sent it again.
//
// Runtime DDL; also in prisma/schema.prisma and the db-prepare list, so a
// publish never drops it.

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "PaidDelivery" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "product" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "refId" TEXT NOT NULL,
    "host" TEXT,
    "toEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "html" TEXT NOT NULL,
    "text" TEXT,
    "attachments" JSONB NOT NULL DEFAULT '[]',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "status" TEXT NOT NULL DEFAULT 'sent',
    "error" TEXT,
    CONSTRAINT "PaidDelivery_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "PaidDelivery_refId_idx" ON "PaidDelivery"("refId")`,
  `CREATE INDEX IF NOT EXISTS "PaidDelivery_createdAt_idx" ON "PaidDelivery"("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "PaidDelivery_toEmail_idx" ON "PaidDelivery"("toEmail")`,
];

let ready: Promise<void> | null = null;
export function ensurePaidDeliveryTable(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}

export type DeliveryAttachment = { name: string; url: string };

export interface DeliveryRecord {
  product: "agent-ready" | "scanner";
  kind: "report" | "kit";
  refId: string;
  host?: string | null;
  to: string;
  subject: string;
  html: string;
  text?: string | null;
  attachments: DeliveryAttachment[];
  locale: string;
  status: "sent" | "failed";
  error?: string | null;
}

/** Saves the copy. Never throws: a failed copy must not block the buyer's email. */
export async function recordDelivery(r: DeliveryRecord): Promise<void> {
  try {
    await ensurePaidDeliveryTable();
    // One failed copy at most: a later try replaces it.
    await prisma.paidDelivery.deleteMany({ where: { product: r.product, kind: r.kind, refId: r.refId, toEmail: r.to.slice(0, 254), status: "failed" } });
    await prisma.paidDelivery.create({
      data: {
        id: `pd${randomBytes(12).toString("hex")}`,
        product: r.product,
        kind: r.kind,
        refId: r.refId,
        host: r.host ?? null,
        toEmail: r.to.slice(0, 254),
        subject: r.subject.slice(0, 300),
        html: r.html.slice(0, 400_000),
        text: r.text?.slice(0, 100_000) ?? null,
        attachments: r.attachments as unknown as object,
        locale: r.locale,
        status: r.status,
        error: r.error?.slice(0, 300) ?? null,
      },
    });
  } catch (err) {
    console.error("[paid-delivery] copy not saved", err instanceof Error ? err.message : err);
  }
}
