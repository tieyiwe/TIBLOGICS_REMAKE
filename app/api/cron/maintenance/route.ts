import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { secretEquals } from "@/lib/require-admin";

// Daily storage clean-up (npm run cron maintenance; part of the in-process
// schedule, lib/cron/in-process.ts). Replit bills the database on its peak
// storage each month, history included, so logs that only grow are trimmed
// here. Each table is optional (created on first use) and handled on its own:
// one missing table or failure never stops the rest. Page views, sessions,
// click and scan logs and rate limits are trimmed by the carts and scanner jobs.

export const maxDuration = 120;

const DAY = 86_400_000;

// [table, date column, days kept, extra condition]
const RULES: Array<[string, string, number, string]> = [
  // AI spend history: 13 months, for year-on-year comparison.
  ["AiUsage", "createdAt", 400, ""],
  ["LoginEvent", "at", 365, ""],
  ["StudyReminderLog", "createdAt", 120, ""],
  ["BlogRefreshLog", "createdAt", 180, ""],
  // Sign-in links: useless once expired.
  ["YouthPortalLogin", "expiresAt", 30, ""],
  // "Sponsor a young person" forms never paid for: a child's first name,
  // email, age and parent email typed by anybody. Paid ones are kept.
  ["YouthSponsorship", "createdAt", 30, `AND "status" = 'checkout'`],
  ["CollaboratorActivityLog", "createdAt", 365, ""],
  ["AcquireEvent", "createdAt", 400, ""],
  // AI Agent Readiness checks nobody bought: each holds the site's robots.txt
  // and links. Paid reports are kept (the buyer's link must keep working).
  ["AgentReadyScan", "createdAt", 45, `AND "tier" = 'free'`],
  // Storage (2026-12): logs that only grow.
  ["StaffEvent", "at", 365, ""],
  // Come-back email log: only the current quiet spell matters (lib/learn/nudges).
  ["LearnStallNudge", "sentAt", 365, ""],
  ["AdminAuditLog", "at", 730, ""],
  ["GrowthLeadEvent", "createdAt", 400, ""],
  ["TouchAttribution", "createdAt", 400, ""],
  // Send-once markers: Stripe retries a webhook for 3 days, the team digest is weekly.
  ["SaleAlert", "createdAt", 60, ""],
  ["TeamEmailClaim", "createdAt", 120, ""],
  ["NewsletterSend", "createdAt", 60, ""],
  // Rate-limit windows that ended a day ago.
  ["RateLimit", "resetAt", 1, ""],
  // Anonymous advisor chat transcripts (app/api/sessions/chat) and the free
  // AI Answer Tracker checks nobody bought (paid reports are kept).
  ["AdminSettings", "updatedAt", 60, `AND "key" LIKE 'chat:%'`],
  ["AnswerCheck", "createdAt", 90, `AND "kind" = 'free'`],
];

// Heavy columns emptied once they are old, keeping the row (the record and
// its status stay; only the bulk goes). A paid delivery's copy of the email
// (up to 400 KB of HTML) after 6 months: "Resend" rebuilds the email from the
// purchase itself, so nothing breaks.
const SLIMS: Array<[string, string, number, string]> = [
  ["PaidDelivery", "createdAt", 180, `"html" = '', "text" = NULL`],
];

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const bearer = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? null;
  if (!secretEquals(bearer, cronSecret)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const deleted: Record<string, number> = {};
  const errors: string[] = [];
  for (const [table, col, days, extra] of RULES) {
    try {
      const present = await prisma.$queryRawUnsafe<Array<{ ok: boolean }>>(`SELECT to_regclass(quote_ident($1)) IS NOT NULL AS ok`, table);
      if (!present[0]?.ok) continue;
      // Only constants from RULES are spliced in; the date is a parameter.
      deleted[table] = await prisma.$executeRawUnsafe(
        `DELETE FROM "${table}" WHERE "${col}" < $1 ${extra}`,
        new Date(Date.now() - days * DAY),
      );
    } catch (err) {
      errors.push(`${table}: ${err instanceof Error ? err.message.slice(0, 120) : String(err)}`);
    }
  }
  const slimmed: Record<string, number> = {};
  for (const [table, col, days, set] of SLIMS) {
    try {
      const present = await prisma.$queryRawUnsafe<Array<{ ok: boolean }>>(`SELECT to_regclass(quote_ident($1)) IS NOT NULL AS ok`, table);
      if (!present[0]?.ok) continue;
      // Only constants from SLIMS are spliced in; the date is a parameter.
      slimmed[table] = await prisma.$executeRawUnsafe(`UPDATE "${table}" SET ${set} WHERE "${col}" < $1 AND "html" <> ''`, new Date(Date.now() - days * DAY));
    } catch (err) {
      errors.push(`${table}: ${err instanceof Error ? err.message.slice(0, 120) : String(err)}`);
    }
  }
  return NextResponse.json({ deleted, slimmed, errors }, { status: errors.length ? 207 : 200 });
}
