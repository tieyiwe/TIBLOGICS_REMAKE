import prisma from "@/lib/prisma";

// AI Policy & Team Readiness Kit table, created at runtime once per process.
// Mirrors the AiPolicy model in prisma/schema.prisma; also run by
// /api/cron/db-prepare.
//
// One row per organisation's kit: the answers, the free outline (preview),
// then after payment the full policy, the staff quiz and the one-page staff
// guide. Reached by its private token (only its hash is stored).
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "AiPolicy" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tokenHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'preview',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "orgName" TEXT NOT NULL,
    "email" TEXT,
    "answers" JSONB NOT NULL,
    "preview" JSONB,
    "document" JSONB,
    "quiz" JSONB,
    "guide" JSONB,
    "ipHash" TEXT,
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "generationStartedAt" TIMESTAMP(3),
    "stripeSessionId" TEXT,
    "amountPaid" INTEGER NOT NULL DEFAULT 0,
    "paidAt" TIMESTAMP(3),
    "readyAt" TIMESTAMP(3),
    "emailedAt" TIMESTAMP(3),
    CONSTRAINT "AiPolicy_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AiPolicy_tokenHash_key" ON "AiPolicy"("tokenHash")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AiPolicy_stripeSessionId_key" ON "AiPolicy"("stripeSessionId")`,
  `CREATE INDEX IF NOT EXISTS "AiPolicy_createdAt_idx" ON "AiPolicy"("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "AiPolicy_status_idx" ON "AiPolicy"("status")`,
  `CREATE INDEX IF NOT EXISTS "AiPolicy_ipHash_createdAt_idx" ON "AiPolicy"("ipHash", "createdAt")`,
];

let ready: Promise<void> | null = null;

export function ensurePolicyTables(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
