import prisma from "@/lib/prisma";

// The organization inquiry table (model OrgInquiry in prisma/schema.prisma),
// created at runtime like the other Learn tables. Keep the two in step. The
// deals themselves are Team rows (lib/learn/orgs/config.ts).

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "OrgInquiry" (
    "id" TEXT NOT NULL,
    "orgName" TEXT NOT NULL,
    "orgType" TEXT NOT NULL DEFAULT 'other',
    "members" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "city" TEXT,
    "contactName" TEXT NOT NULL,
    "contactRole" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "website" TEXT,
    "goals" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "status" TEXT NOT NULL DEFAULT 'new',
    "note" TEXT,
    "teamId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OrgInquiry_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "OrgInquiry_status_createdAt_idx" ON "OrgInquiry"("status", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "OrgInquiry_email_idx" ON "OrgInquiry"("email")`,
];

let ready: Promise<void> | null = null;

/** Throws if the table cannot be created; callers decide how to degrade. */
export function ensureOrgTables(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
