import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

// Creates every table, column and index the app makes at runtime, all at
// once. Used to bring a fresh or lagging DEVELOPMENT database level with
// production before publishing on Replit: Replit compares the two schemas and
// would otherwise offer to drop production tables that the dev database has
// never created. Every statement is CREATE/ALTER ... IF NOT EXISTS, so running
// it again (or against production) changes nothing.
//
//   npm run cron dbprep          (CRON_SECRET bearer, like the other jobs)

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const STEPS: Array<[string, () => Promise<unknown>]> = [
  ["lib/admin/audit", () => import("@/lib/admin/audit").then((m) => m.ensureAuditTable())],
  ["lib/admin/team/db", () => import("@/lib/admin/team/db").then((m) => m.ensureTeamAccessTables())],
  ["lib/growth/acquire/db", () => import("@/lib/growth/acquire/db").then((m) => m.ensureAcquireTables())],
  ["lib/growth/outreach/db", () => import("@/lib/growth/outreach/db").then((m) => m.ensureOutreachTables())],
  ["lib/growth/db", () => import("@/lib/growth/db").then((m) => m.ensureGrowthTables())],
  ["lib/ai-usage", () => import("@/lib/ai-usage").then((m) => m.ensureAiUsageTable())],
  ["lib/toolkit/db", () => import("@/lib/toolkit/db").then((m) => m.ensureToolkitTables())],
  ["lib/promotions/db", () => import("@/lib/promotions/db").then((m) => m.ensurePromotionTables())],
  ["lib/monitor/db", () => import("@/lib/monitor/db").then((m) => m.ensureMonitorTables())],
  ["lib/payments/sale-alert", () => import("@/lib/payments/sale-alert").then((m) => m.ensureSaleAlertTable())],
  ["lib/payments/guard", () => import("@/lib/payments/guard").then((m) => m.ensurePaymentGuardTables())],
  ["lib/newsletter/db", () => import("@/lib/newsletter/db").then((m) => m.ensureNewsletterSendTable())],
  ["lib/scanner/db", () => import("@/lib/scanner/db").then((m) => m.ensureScannerColumns())],
  ["lib/booking/db", () => import("@/lib/booking/db").then((m) => m.ensureBookingColumns())],
  ["lib/analytics/db", () => import("@/lib/analytics/db").then((m) => m.ensureAnalyticsTables())],
  ["lib/cyber/db", () => import("@/lib/cyber/db").then((m) => m.ensureCyberTables())],
  ["lib/calculator/plan", () => import("@/lib/calculator/plan").then((m) => m.ensureCalculatorTables())],
  ["lib/agent-ready/db", () => import("@/lib/agent-ready/db").then((m) => m.ensureAgentReadyTables())],
  ["lib/payments/delivery-copy", () => import("@/lib/payments/delivery-copy").then((m) => m.ensurePaidDeliveryTable())],
  ["lib/mail/retry", () => import("@/lib/mail/retry").then((m) => m.ensureMailRetryTable())],
  ["lib/blueprint/db", () => import("@/lib/blueprint/db").then((m) => m.ensureBlueprintTables())],
  ["lib/answers/db", () => import("@/lib/answers/db").then((m) => m.ensureAnswersTables())],
  ["lib/receptionist/db", () => import("@/lib/receptionist/db").then((m) => m.ensureReceptionistTables())],
  ["lib/policy/db", () => import("@/lib/policy/db").then((m) => m.ensurePolicyTables())],
  ["lib/learn/community/db", () => import("@/lib/learn/community/db").then((m) => m.ensureCommunityTables())],
  ["lib/learn/admin/learners", () => import("@/lib/learn/admin/learners").then((m) => m.ensureLearnerTables())],
  ["lib/learn/admin/columns", () => import("@/lib/learn/admin/columns").then((m) => m.ensureLearnEditColumns())],
  ["lib/learn/reminders/db", () => import("@/lib/learn/reminders/db").then((m) => m.ensureReminderTables())],
  ["lib/learn/referrals/db", () => import("@/lib/learn/referrals/db").then((m) => m.ensureReferralTables())],
  ["lib/learn/team/db", () => import("@/lib/learn/team/db").then((m) => m.ensureTeamTables())],
  ["lib/learn/logins", () => import("@/lib/learn/logins").then((m) => m.ensureLoginEventTable())],
  ["lib/learn/method/db", () => import("@/lib/learn/method/db").then((m) => m.ensureMethodTables())],
  ["lib/learn/skill-badges/db", () => import("@/lib/learn/skill-badges/db").then((m) => m.ensureSkillBadgeTables())],
  ["lib/learn/drafts/db", () => import("@/lib/learn/drafts/db").then((m) => m.ensureDraftTable())],
  ["lib/learn/account-status/db", () => import("@/lib/learn/account-status/db").then((m) => m.ensureAccountTables())],
  ["lib/learn/track-subscriptions", () => import("@/lib/learn/track-subscriptions").then((m) => m.ensureTrackSubscriptionTables())],
  ["lib/learn/quiz-session", () => import("@/lib/learn/quiz-session").then((m) => m.ensureQuizSessionTable())],
  ["lib/learn/purchases", () => import("@/lib/learn/purchases").then((m) => m.ensureTrackPurchaseTable())],
  ["lib/learn/scholarship/db", () => import("@/lib/learn/scholarship/db").then((m) => m.ensureScholarshipTables())],
  ["lib/learn/scholarship/sponsor-leads", () => import("@/lib/learn/scholarship/sponsor-leads").then((m) => m.ensureSponsorLeadTable())],
  ["lib/learn/orgs/db", () => import("@/lib/learn/orgs/db").then((m) => m.ensureOrgTables())],
  ["lib/learn/join/pending", () => import("@/lib/learn/join/pending").then((m) => m.ensurePendingEnrollmentTable())],
  ["lib/learn/leaderboard", () => import("@/lib/learn/leaderboard").then((m) => m.ensureLeaderboardColumn())],
  ["lib/reviews/db", () => import("@/lib/reviews/db").then((m) => m.ensureReviewTables())],
  ["lib/blog/engage/db", () => import("@/lib/blog/engage/db").then((m) => m.ensureEngageTables())],
  ["lib/learn/youth-account", () => import("@/lib/learn/youth-account").then((m) => m.ensureYouthColumns())],
  ["lib/learn/game-forge/db", () => import("@/lib/learn/game-forge/db").then((m) => m.ensureGameForgeTables())],
  ["lib/learn/tutor/db", () => import("@/lib/learn/tutor/db").then((m) => m.ensureTutorTables())],
  ["lib/learn/live/db", () => import("@/lib/learn/live/db").then((m) => m.ensureLiveTables())],
  ["lib/learn/challenge/db", () => import("@/lib/learn/challenge/db").then((m) => m.ensureChallengeTables())],
  ["lib/learn/inbox/db", () => import("@/lib/learn/inbox/db").then((m) => m.ensureCommsTables())],
  ["lib/learn/inbox/notifications", () => import("@/lib/learn/inbox/notifications").then((m) => m.ensureNotificationTables())],
  ["lib/learn/support/db", () => import("@/lib/learn/support/db").then((m) => m.ensureSupportTables())],
  ["lib/learn/video/db", () => import("@/lib/learn/video/db").then((m) => m.ensureVideoTables())],
  ["lib/learn/recap", () => import("@/lib/learn/recap").then((m) => m.ensureRecapTable())],
  ["lib/learn/glossary/review", () => import("@/lib/learn/glossary/review").then((m) => m.ensureGlossarySeenTable())],
  ["lib/learn/explain", () => import("@/lib/learn/explain").then((m) => m.ensureExplainTable())],
  ["lib/learn/cert/ref", () => import("@/lib/learn/cert/ref").then((m) => m.ensureCertificateColumns())],
  ["lib/learn/mastery/db", () => import("@/lib/learn/mastery/db").then((m) => m.ensureMasteryTables())],
  ["lib/i18n/content", () => import("@/lib/i18n/content").then((m) => m.ensureTable())],
  ["lib/cache/public-data", () => import("@/lib/cache/public-data").then((m) => m.ensureTable())],
  ["lib/admin/command-center/db (pm)", () => import("@/lib/admin/command-center/db").then((m) => m.ensurePmTables())],
  ["lib/admin/command-center/db (finance)", () => import("@/lib/admin/command-center/db").then((m) => m.ensureFinanceTables())],
  ["lib/service-requests/db", () => import("@/lib/service-requests/db").then((m) => m.ensureRequestTables())],
  ["lib/learn/nudges/db", () => import("@/lib/learn/nudges/db").then((m) => m.ensureNudgeTables())],
  ["lib/admin/push/db", () => import("@/lib/admin/push/db").then((m) => m.ensurePushTables())],
  ["lib/db/warm", () => import("@/lib/db/warm").then((m) => m.warmDatabase())],
];

function authorised(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !got) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function run(req: NextRequest) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const results: Array<{ step: string; ok: boolean; error?: string }> = [];
  for (const [step, fn] of STEPS) {
    try {
      await fn();
      results.push({ step, ok: true });
    } catch (err) {
      results.push({ step, ok: false, error: err instanceof Error ? err.message.slice(0, 300) : String(err) });
    }
  }
  const failed = results.filter((r) => !r.ok);
  // The proof that matters before publishing: every table and column in
  // prisma/schema.prisma exists in this database. One missing here is one
  // Replit would offer to DROP from production, with its data.
  let missing: string[] = [];
  try {
    const have = new Set(
      (await prisma.$queryRawUnsafe<Array<{ c: string }>>(`SELECT table_name || '.' || column_name AS c FROM information_schema.columns WHERE table_schema = current_schema()`)).map((r) => r.c),
    );
    const tables = new Set([...have].map((c) => c.slice(0, c.indexOf("."))));
    missing = Prisma.dmmf.datamodel.models
      .flatMap((m) => {
        const t = m.dbName ?? m.name;
        if (!tables.has(t)) return [t];
        return m.fields.filter((f) => f.kind !== "object").map((f) => `${t}.${f.dbName ?? f.name}`).filter((c) => !have.has(c));
      })
      .sort();
  } catch (err) {
    failed.push({ step: "verify tables", ok: false, error: err instanceof Error ? err.message.slice(0, 300) : String(err) });
  }
  const ok = failed.length === 0 && missing.length === 0;
  return NextResponse.json({ ok, steps: results.length, failed, missing }, { status: ok ? 200 : 500 });
}

export const GET = run;
export const POST = run;
