import prisma from "@/lib/prisma";

// Who a newsletter campaign was already sent to (lib/newsletter/send.ts).
// Emptied after 60 days by the maintenance job.
let ready: Promise<void> | null = null;
export function ensureNewsletterSendTable(): Promise<void> {
  ready ??= prisma
    .$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS "NewsletterSend" (
        "campaignId" TEXT NOT NULL,
        "email" TEXT NOT NULL,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "NewsletterSend_pkey" PRIMARY KEY ("campaignId", "email")
      )`,
    )
    .then(
      () => undefined,
      (err) => {
        ready = null;
        throw err;
      },
    );
  return ready;
}
