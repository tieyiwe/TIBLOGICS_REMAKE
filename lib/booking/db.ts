import prisma from "@/lib/prisma";

// Runtime columns on Appointment (attendance, owner alert, reminders,
// cancellation notice). They mirror the Appointment model in
// prisma/schema.prisma (no migrations); the db-prepare job runs this too.
const STATEMENTS = [
  `ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "attendance" TEXT NOT NULL DEFAULT 'pending'`,
  `ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "attendanceAt" TIMESTAMP(3)`,
  `ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "attendanceNote" TEXT`,
  `ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "alertSentAt" TIMESTAMP(3)`,
  `ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "alertError" TEXT`,
  `ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "alertTries" INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "reminder24At" TIMESTAMP(3)`,
  `ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "reminder1At" TIMESTAMP(3)`,
  `ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "cancelNotifiedAt" TIMESTAMP(3)`,
];

let ready: Promise<void> | null = null;
export function ensureBookingColumns(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
