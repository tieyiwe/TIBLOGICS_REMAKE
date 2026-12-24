import prisma from "@/lib/prisma";

// Instant AI Receptionist tables, created at runtime once per process.
// Mirrors ReceptionistBot and ReceptionistLead in prisma/schema.prisma; also
// run by /api/cron/db-prepare.
//
// ReceptionistBot: one assistant built from one website. `publicId` is in the
// embed code (safe to show); the owner manages it through a private link
// (only `manageHash` is stored). Plan "demo" (try it on our page) or "live"
// (subscription, embedded on the customer's site).
// ReceptionistLead: a visitor who left their details for the business.
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "ReceptionistBot" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publicId" TEXT NOT NULL,
    "manageHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'building',
    "plan" TEXT NOT NULL DEFAULT 'demo',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "website" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "businessName" TEXT,
    "knowledge" JSONB,
    "pages" JSONB,
    "settings" JSONB,
    "ownerEmail" TEXT,
    "ipHash" TEXT,
    "error" TEXT,
    "demoMessages" INTEGER NOT NULL DEFAULT 0,
    "monthKey" TEXT,
    "monthMessages" INTEGER NOT NULL DEFAULT 0,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "subscriptionStatus" TEXT,
    "currentPeriodEnd" TIMESTAMP(3),
    "activatedAt" TIMESTAMP(3),
    "lastRebuiltAt" TIMESTAMP(3),
    CONSTRAINT "ReceptionistBot_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "ReceptionistBot_publicId_key" ON "ReceptionistBot"("publicId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "ReceptionistBot_manageHash_key" ON "ReceptionistBot"("manageHash")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "ReceptionistBot_stripeSubscriptionId_key" ON "ReceptionistBot"("stripeSubscriptionId")`,
  `CREATE INDEX IF NOT EXISTS "ReceptionistBot_createdAt_idx" ON "ReceptionistBot"("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "ReceptionistBot_domain_idx" ON "ReceptionistBot"("domain")`,
  `CREATE INDEX IF NOT EXISTS "ReceptionistBot_ipHash_createdAt_idx" ON "ReceptionistBot"("ipHash", "createdAt")`,
  `CREATE TABLE IF NOT EXISTS "ReceptionistLead" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "botId" TEXT NOT NULL,
    "name" TEXT,
    "contact" TEXT NOT NULL,
    "message" TEXT,
    "transcript" JSONB,
    "notifiedAt" TIMESTAMP(3),
    CONSTRAINT "ReceptionistLead_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "ReceptionistLead_botId_createdAt_idx" ON "ReceptionistLead"("botId", "createdAt")`,
  `DO $$ BEGIN
     ALTER TABLE "ReceptionistLead" ADD CONSTRAINT "ReceptionistLead_botId_fkey" FOREIGN KEY ("botId") REFERENCES "ReceptionistBot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
   EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
];

let ready: Promise<void> | null = null;

export function ensureReceptionistTables(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
