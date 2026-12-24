import prisma from "@/lib/prisma";
import { escapeHtml } from "@/lib/require-admin";

// The emails that hand over something a customer paid for or booked (download
// links, a seat, a meeting, a report). Each is sent once, when the payment
// lands; if the mail server refuses or is down at that moment, the send is
// noted here and the hourly "blueprints" job (app/api/cron/blueprints) tries
// it again for two days, then tells the owner.
//
// Only what to send is stored, never the message: every try is written from
// the current record, so an order refunded or a meeting cancelled meanwhile
// gets nothing.
//
// Runtime DDL; also in prisma/schema.prisma and the db-prepare list.

const SITE = (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com").replace(/\/$/, "");
const HOUR = 3_600_000;
const GIVE_UP_MS = 48 * HOUR;

let ready: Promise<void> | null = null;
export function ensureMailRetryTable(): Promise<void> {
  ready ??= prisma
    .$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS "MailRetry" (
        "id" TEXT NOT NULL,
        "kind" TEXT NOT NULL,
        "ref" TEXT NOT NULL,
        "attempts" INTEGER NOT NULL DEFAULT 1,
        "nextAt" TIMESTAMP(3) NOT NULL,
        "error" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "closedAt" TIMESTAMP(3),
        CONSTRAINT "MailRetry_pkey" PRIMARY KEY ("id")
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

/** What each email is, where the team finds the record, and how to send it (nothing when it no longer applies). */
const MAILS = {
  order: { label: "Shop order (download links)", admin: "/admin_pro/shop", send: (id: string) => import("@/lib/shop/order-email").then((m) => m.sendOrderEmail(id)) },
  event: { label: "Event seat confirmation", admin: "/admin_pro/events", send: (id: string) => import("@/lib/events/confirm").then((m) => m.sendWelcome(id)) },
  booking: { label: "Meeting confirmation", admin: "/admin_pro/appointments", send: (id: string) => import("@/lib/booking/notify").then((m) => m.sendConfirmationFor(id)) },
  "blueprint-paid": { label: "Automation Blueprint: link and credit code", admin: "/admin_pro/blueprints", send: (id: string) => import("@/lib/blueprint/billing").then((m) => m.sendPaidEmail(id)) },
  "blueprint-ready": { label: "Automation Blueprint: ready", admin: "/admin_pro/blueprints", send: (id: string) => import("@/lib/blueprint/generate").then((m) => m.sendReadyEmail(id)) },
  plan: { label: "Cost calculator Full Plan: access link", admin: "/admin_pro/scanner-leads", send: (id: string) => import("@/lib/calculator/plan").then((m) => m.sendPlanEmail(id)) },
  monitor: { label: "Readiness Monitor: dashboard link", admin: "/admin_pro/monitor", send: (id: string) => import("@/lib/monitor/billing").then((m) => m.sendMonitorWelcome(id)) },
  receptionist: { label: "AI Receptionist: live, with the website code", admin: "/admin_pro/ai-receptionist", send: (id: string) => import("@/lib/receptionist/billing").then((m) => m.sendLive(id)) },
  scanner: { label: "Website scanner: full report", admin: "/admin_pro/scanner-leads/deliveries", send: (id: string) => import("@/lib/scanner/email").then((m) => m.sendReportReadyEmail(id)) },
  "agent-report": { label: "AI Agent Readiness: report", admin: "/admin_pro/scanner-leads/deliveries", send: (id: string) => import("@/lib/agent-ready/service").then((m) => m.sendPurchase(id, "report")) },
  "agent-kit": { label: "AI Agent Readiness: fix kit", admin: "/admin_pro/scanner-leads/deliveries", send: (id: string) => import("@/lib/agent-ready/service").then((m) => m.sendPurchase(id, "kit")) },
} satisfies Record<string, { label: string; admin: string; send: (id: string) => Promise<unknown> }>;
export type MailKind = keyof typeof MAILS;

const text = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 300);
/** The address itself was refused: trying again cannot help. */
const refused = (err: unknown) => {
  const e = err as { code?: string; responseCode?: number } | null;
  return e?.code === "EENVELOPE" && (e.responseCode ?? 0) >= 550 && (e.responseCode ?? 0) <= 553;
};

/** Sends one of the emails above; if it fails, it is noted for the hourly job, and the error is still thrown. */
export async function sendOrRetry(kind: MailKind, ref: string): Promise<void> {
  const id = `${kind}:${ref}`;
  try {
    await MAILS[kind].send(ref);
  } catch (err) {
    try {
      await ensureMailRetryTable();
      const nextAt = new Date(Date.now() + 5 * 60_000);
      await prisma.mailRetry.upsert({ where: { id }, create: { id, kind, ref, nextAt, error: text(err) }, update: { nextAt, error: text(err), closedAt: null, createdAt: new Date() } });
    } catch (e) {
      console.error("[mail-retry] not noted", id, text(e));
    }
    throw err;
  }
}

/** The hourly job: the noted emails that are due. */
export async function retryMails(limit = 40): Promise<{ sent: number; failed: number; gaveUp: number }> {
  await ensureMailRetryTable();
  const out = { sent: 0, failed: 0, gaveUp: 0 };
  const rows = await prisma.mailRetry.findMany({ where: { closedAt: null, nextAt: { lte: new Date() }, kind: { in: Object.keys(MAILS) } }, orderBy: { nextAt: "asc" }, take: limit });
  for (const r of rows) {
    // Claimed first, so two overlapping runs send once.
    const claimed = await prisma.mailRetry.updateMany({ where: { id: r.id, nextAt: r.nextAt, closedAt: null }, data: { nextAt: new Date(Date.now() + HOUR - 5 * 60_000), attempts: { increment: 1 } } });
    if (claimed.count !== 1) continue;
    const mail = MAILS[r.kind as MailKind];
    try {
      await mail.send(r.ref);
      await prisma.mailRetry.deleteMany({ where: { id: r.id } });
      out.sent++;
    } catch (err) {
      console.error("[mail-retry]", r.id, text(err));
      await prisma.mailRetry.updateMany({ where: { id: r.id }, data: { error: text(err) } });
      out.failed++;
      if (!refused(err) && Date.now() - r.createdAt.getTime() < GIVE_UP_MS) continue;
      // Closed only once the owner has been told.
      const told = await alertOwner(`Customer email NOT delivered: ${mail.label}`, `A customer's email could not be sent, and it will not be tried again: <strong>${escapeHtml(mail.label)}</strong> (record ${escapeHtml(r.ref)}).<br>Last error: ${escapeHtml(text(err))}`, mail.admin);
      if (told) {
        await prisma.mailRetry.updateMany({ where: { id: r.id }, data: { closedAt: new Date() } });
        out.gaveUp++;
      }
    }
  }
  return out;
}

async function alertOwner(subject: string, body: string, admin: string): Promise<boolean> {
  const { sendSalesAlertEmail } = await import("@/lib/resend");
  return sendSalesAlertEmail(subject.replace(/[\r\n]+/g, " ").slice(0, 200), `<p>${body}</p><p><a href="${SITE}${admin}">Open in admin</a></p>`).then(
    () => true,
    (err) => (console.error("[mail-retry] owner alert", text(err)), false),
  );
}

/**
 * Paid AI documents whose automatic tries are used up: the customer has paid,
 * is told "we've been notified", and nothing will finish it by itself. The
 * owner is told once for each.
 */
export async function alertStuckOrders(): Promise<number> {
  await ensureMailRetryTable();
  const since = new Date(Date.now() - 30 * 24 * HOUR);
  const stale = new Date(Date.now() - HOUR);
  const [{ MAX_ATTEMPTS: bpMax }, { MAX_ATTEMPTS: kitMax }, { MAX_ATTEMPTS: checkMax }] = await Promise.all([import("@/lib/blueprint/config"), import("@/lib/policy/config"), import("@/lib/answers/config")]);
  const [blueprints, kits, checks] = await Promise.all([
    prisma.blueprint.findMany({ where: { paidAt: { gte: since }, attempts: { gte: bpMax }, OR: [{ status: "failed" }, { status: "generating", generationStartedAt: { lt: stale } }] }, take: 50, select: { id: true, company: true, email: true, error: true } }),
    prisma.aiPolicy.findMany({ where: { paidAt: { gte: since }, attempts: { gte: kitMax }, OR: [{ status: "failed" }, { status: "generating", generationStartedAt: { lt: stale } }] }, take: 50, select: { id: true, orgName: true, email: true, error: true } }),
    prisma.answerCheck.findMany({ where: { kind: "full", paidAt: { gte: since }, attempts: { gte: checkMax }, OR: [{ status: "failed" }, { status: "running", startedAt: { lt: stale } }] }, take: 50, select: { id: true, business: true, email: true, error: true } }),
  ]);
  const all = [
    ...blueprints.map((b) => ({ id: b.id, product: "Automation Blueprint", who: b.company, email: b.email as string | null, error: b.error, admin: "/admin_pro/blueprints" })),
    ...kits.map((k) => ({ id: k.id, product: "AI Policy Kit", who: k.orgName, email: k.email, error: k.error, admin: "/admin_pro/ai-policy" })),
    ...checks.map((c) => ({ id: c.id, product: "AI Answer Tracker report", who: c.business, email: c.email, error: c.error, admin: "/admin_pro/ai-answers" })),
  ];
  let told = 0;
  for (const s of all) {
    const id = `stuck:${s.id}`;
    const claimed = await prisma.mailRetry.createMany({ data: [{ id, kind: "stuck", ref: s.id, nextAt: new Date(), closedAt: new Date() }], skipDuplicates: true });
    if (claimed.count !== 1) continue;
    const ok = await alertOwner(
      `Paid order needs you: ${s.product} for ${s.who}`,
      `<strong>${escapeHtml(s.product)}</strong> for ${escapeHtml(s.who)} (${escapeHtml(s.email ?? "no email")}) is paid but could not be written after every automatic try.<br>Last error: ${escapeHtml(s.error ?? "none recorded")}<br>Write it again from admin, or finish it by hand.`,
      s.admin,
    );
    if (ok) told++;
    else await prisma.mailRetry.deleteMany({ where: { id } });
  }
  return told;
}
