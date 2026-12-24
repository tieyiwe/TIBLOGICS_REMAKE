import prisma from "@/lib/prisma";

// "Come back" emails (lib/learn/nudges): one row per email sent. Also in
// prisma/schema.prisma (LearnStallNudge) and the db-prepare STEPS.
const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "LearnStallNudge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL REFERENCES "Student"("id") ON DELETE CASCADE,
    "trackId" TEXT NOT NULL,
    "step" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS "LearnStallNudge_studentId_sentAt_idx" ON "LearnStallNudge"("studentId", "sentAt")`,
  `CREATE INDEX IF NOT EXISTS "LearnStallNudge_sentAt_idx" ON "LearnStallNudge"("sentAt")`,
];

let ready: Promise<void> | null = null;

export function ensureNudgeTables(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
