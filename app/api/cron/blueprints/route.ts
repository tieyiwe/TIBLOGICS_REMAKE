import { NextRequest, NextResponse } from "next/server";
import { secretEquals } from "@/lib/require-admin";
import { generateBlueprint, pendingBlueprints } from "@/lib/blueprint/generate";
import { emailPending, generatePolicy, pendingPolicies } from "@/lib/policy/generate";
import { pendingPaidChecks } from "@/lib/answers/service";
import { alertStuckOrders, retryMails } from "@/lib/mail/retry";
import { emailFinishedChecks, runCheck } from "@/lib/answers/run";
import { sendPendingPlanEmails } from "@/lib/calculator/plan";
import { thankPendingDonations } from "@/lib/learn/scholarship/donations";

// Safety net for paid products whose first run did not finish (a restart
// mid-generation, a model outage, the AI budget saying "later"): Automation
// Blueprints, AI Policy Kits (and their "ready" emails) and AI Answer Tracker
// full reports. Each normally runs right after payment; this only catches
// the stragglers, so one hourly job covers all three. It also sends again the
// customer emails that failed (lib/mail/retry.ts):
//   npm run cron blueprints
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const bearer = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? null;
  if (!secretEquals(bearer, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const outcomes: Record<string, number> = {};
  const count = (k: string) => (outcomes[k] = (outcomes[k] ?? 0) + 1);

  const ids = await pendingBlueprints(3);
  for (const id of ids) count(`blueprint:${await generateBlueprint(id).catch(() => "failed" as const)}`);

  const policies = await pendingPolicies(3).catch(() => ({ write: [] as string[], email: [] as string[] }));
  for (const id of policies.write) count(`policy:${await generatePolicy(id).catch(() => "failed" as const)}`);
  for (const id of policies.email) await emailPending(id).catch(() => {});

  const checks = await pendingPaidChecks(3).catch(() => [] as string[]);
  for (const id of checks) count(`answers:${await runCheck(id).catch(() => "failed" as const)}`);

  const answerEmails = await emailFinishedChecks().catch(() => 0);

  // Customer emails the mail server refused, and paid orders only a person can finish now.
  const log = (what: string) => (err: unknown) => (console.error(`[cron/blueprints] ${what}`, err instanceof Error ? err.message : err), null);
  const mails = await retryMails().catch(log("mail retries"));
  const stuckAlerts = await alertStuckOrders().catch(log("stuck orders"));

  // Receipts that could not be sent when the payment arrived (mail server down).
  const planEmails = await sendPendingPlanEmails().catch(() => 0);
  const giftThanks = await thankPendingDonations().catch(() => 0);

  return NextResponse.json({ pending: ids.length + policies.write.length + checks.length, policyEmails: policies.email.length, answerEmails, mails, stuckAlerts, planEmails, giftThanks, ...outcomes });
}
