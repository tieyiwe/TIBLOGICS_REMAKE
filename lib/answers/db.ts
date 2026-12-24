import prisma from "@/lib/prisma";

// AI Answer Tracker tables, created at runtime once per process (no
// migrations in this project). Mirrors the AnswerCheck model in
// prisma/schema.prisma; also run by /api/cron/db-prepare.
//
// One row per check: a free check (one question) or a paid full report (up
// to 10 questions). Reached by its private token (only its hash is stored).
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "AnswerCheck" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tokenHash" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'free',
    "status" TEXT NOT NULL DEFAULT 'queued',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "business" TEXT NOT NULL,
    "website" TEXT,
    "location" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "competitors" JSONB,
    "results" JSONB,
    "summary" JSONB,
    "email" TEXT,
    "ipHash" TEXT,
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "parentId" TEXT,
    "stripeSessionId" TEXT,
    "amountPaid" INTEGER NOT NULL DEFAULT 0,
    "paidAt" TIMESTAMP(3),
    "emailedAt" TIMESTAMP(3),
    CONSTRAINT "AnswerCheck_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AnswerCheck_tokenHash_key" ON "AnswerCheck"("tokenHash")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AnswerCheck_stripeSessionId_key" ON "AnswerCheck"("stripeSessionId")`,
  `CREATE INDEX IF NOT EXISTS "AnswerCheck_createdAt_idx" ON "AnswerCheck"("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "AnswerCheck_status_idx" ON "AnswerCheck"("status")`,
  `CREATE INDEX IF NOT EXISTS "AnswerCheck_ipHash_createdAt_idx" ON "AnswerCheck"("ipHash", "createdAt")`,
];

let ready: Promise<void> | null = null;

export function ensureAnswersTables(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
