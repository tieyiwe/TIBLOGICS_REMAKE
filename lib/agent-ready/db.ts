import prisma from "@/lib/prisma";

// The AgentReadyScan table (runtime DDL like the other tables; also in
// prisma/schema.prisma and the db-prepare list, so a publish never drops it).

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "AgentReadyScan" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "url" TEXT NOT NULL,
    "host" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "ipHash" TEXT,
    "score" INTEGER NOT NULL DEFAULT 0,
    "verdict" TEXT NOT NULL DEFAULT 'notReady',
    "result" JSONB NOT NULL,
    "tier" TEXT NOT NULL DEFAULT 'free',
    "email" TEXT,
    "reportSessionId" TEXT,
    "kitSessionId" TEXT,
    "amountPaid" INTEGER NOT NULL DEFAULT 0,
    "paidAt" TIMESTAMP(3),
    "rescans" INTEGER NOT NULL DEFAULT 0,
    "staff" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "AgentReadyScan_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AgentReadyScan_token_key" ON "AgentReadyScan"("token")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AgentReadyScan_reportSessionId_key" ON "AgentReadyScan"("reportSessionId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AgentReadyScan_kitSessionId_key" ON "AgentReadyScan"("kitSessionId")`,
  `CREATE INDEX IF NOT EXISTS "AgentReadyScan_host_idx" ON "AgentReadyScan"("host")`,
  `CREATE INDEX IF NOT EXISTS "AgentReadyScan_tier_idx" ON "AgentReadyScan"("tier")`,
  `CREATE INDEX IF NOT EXISTS "AgentReadyScan_createdAt_idx" ON "AgentReadyScan"("createdAt")`,
  // A $5 scan of a site already checked once (its Stripe session: one scan per payment).
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "scanSessionId" TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AgentReadyScan_scanSessionId_key" ON "AgentReadyScan"("scanSessionId")`,
  // A copy of a recent check of the same site (shown again, not scanned again).
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "reusedFrom" TEXT`,
  // Delivery of the purchase email (report or kit): when it went out, or why not.
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "emailedAt" TIMESTAMP(3)`,
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "emailError" TEXT`,
  // Given by staff (no payment): who, for the admin list.
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "grantedBy" TEXT`,
  // The public share card of a score of 80+ (its own id: never the report's token).
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "shareId" TEXT`,
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "shareLocale" TEXT`,
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "sharedAt" TIMESTAMP(3)`,
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "shareViews" INTEGER NOT NULL DEFAULT 0`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AgentReadyScan_shareId_key" ON "AgentReadyScan"("shareId")`,
  // The score as shared: the card stays as it was posted, whatever later re-scans say.
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "shareScore" INTEGER`,
  // Cards shared before "shareScore" existed keep the score they have now.
  `UPDATE "AgentReadyScan" SET "shareScore" = "score" WHERE "shareId" IS NOT NULL AND "shareScore" IS NULL AND "score" >= 80`,
  // The score of the first measure (a kit re-scan updates "score"; this stays), for Analytics.
  `ALTER TABLE "AgentReadyScan" ADD COLUMN IF NOT EXISTS "firstScore" INTEGER`,
  `UPDATE "AgentReadyScan" SET "firstScore" = "score" WHERE "firstScore" IS NULL AND "rescans" = 0`,
];

let ready: Promise<void> | null = null;
export function ensureAgentReadyTables(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
