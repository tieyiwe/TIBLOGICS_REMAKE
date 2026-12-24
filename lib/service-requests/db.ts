import prisma from "@/lib/prisma";

// The request pipeline's runtime schema (also in prisma/schema.prisma and the
// db-prepare STEPS): when we replied, when the stage last changed, who owns
// it and when to follow up, plus a timeline of replies, notes and stage
// changes. Older rows' words for stages are brought in line once.
const STATEMENTS = [
  `ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "repliedAt" TIMESTAMP(3)`,
  `ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "stageAt" TIMESTAMP(3)`,
  `ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "assignee" TEXT`,
  `ALTER TABLE "ServiceRequest" ADD COLUMN IF NOT EXISTS "followUpAt" TIMESTAMP(3)`,
  `CREATE TABLE IF NOT EXISTS "ServiceRequestEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestId" TEXT NOT NULL REFERENCES "ServiceRequest"("id") ON DELETE CASCADE,
    "kind" TEXT NOT NULL,
    "fromStage" TEXT,
    "toStage" TEXT,
    "body" TEXT,
    "actor" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS "ServiceRequestEvent_requestId_at_idx" ON "ServiceRequestEvent"("requestId", "at")`,
  `UPDATE "ServiceRequest" SET "status" = 'NEW' WHERE "status" = 'pending'`,
  `UPDATE "ServiceRequest" SET "status" = 'REPLIED' WHERE "status" = 'CONTACTED'`,
];

let ready: Promise<void> | null = null;

export function ensureRequestTables(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
