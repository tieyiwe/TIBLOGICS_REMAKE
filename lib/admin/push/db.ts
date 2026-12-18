import prisma from "@/lib/prisma";

// Tables for admin push alerts (also in prisma/schema.prisma, and in the
// db-prepare STEPS so a Replit publish never tries to drop them).
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "AdminPushDevice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "staffId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "label" TEXT,
    "muted" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "failCount" INTEGER NOT NULL DEFAULT 0,
    "lastSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "AdminPushDevice_endpoint_key" ON "AdminPushDevice"("endpoint")`,
  `CREATE INDEX IF NOT EXISTS "AdminPushDevice_staffId_idx" ON "AdminPushDevice"("staffId")`,
  `ALTER TABLE "AdminPushDevice" ADD COLUMN IF NOT EXISTS "lastError" TEXT`,
  `CREATE TABLE IF NOT EXISTS "AdminPushKey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "publicKey" TEXT NOT NULL,
    "privateKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
];

let ready: Promise<void> | null = null;

export function ensurePushTables(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
