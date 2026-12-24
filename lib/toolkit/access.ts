import prisma from "@/lib/prisma";
import { OWNER_EMAIL } from "@/lib/auth";
import { getStudent, type StudentSession } from "@/lib/learn/session";
import { ensureToolkitTables } from "./db";
import { toolkitPlans, type PlanInfo, type ToolkitPlan } from "./config";

// Who may use Toolkit Live, and how much they have left this month.

export interface ToolkitAccess {
  student: StudentSession;
  plan: PlanInfo | null;
  status: string | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
  hasBilling: boolean;
}

// "comped" is free access granted from the admin Test access page.
const ENTITLED = new Set(["active", "trialing", "past_due", "comped"]);
const PAST_DUE_GRACE_MS = 7 * 86_400_000;

export async function getToolkitAccess(): Promise<ToolkitAccess | null> {
  const student = await getStudent();
  if (!student) return null;
  await ensureToolkitTables();
  const sub = await prisma.toolkitSubscription.findUnique({ where: { studentId: student.id } });
  const plans = toolkitPlans();
  // past_due keeps access for a 7-day grace from the first failed renewal, as
  // the Academy plans do (rows from before graceUntil existed: from the last
  // time the row changed, which is that failure or later).
  const graceOver = sub?.status === "past_due" && Date.now() > (sub.graceUntil?.getTime() ?? sub.updatedAt.getTime() + PAST_DUE_GRACE_MS);
  const entitled = !!sub && ENTITLED.has(sub.status) && !graceOver;
  // The site owner's own learner account always has the full plan, for testing.
  const owner = !entitled && student.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
  return {
    student,
    plan: entitled ? plans[sub!.plan as ToolkitPlan] ?? null : owner ? plans.toolkit : null,
    status: owner ? "comped" : sub?.status ?? null,
    cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
    currentPeriodEnd: sub?.currentPeriodEnd ?? null,
    hasBilling: !!sub?.stripeCustomerId,
  };
}

function monthStart(): Date {
  const n = new Date();
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 1));
}

/** Metered runs used this calendar month (UTC). Rule-only checks are free and not counted. */
export async function runsUsed(studentId: string): Promise<number> {
  return prisma.toolkitRun.count({
    where: { studentId, kind: { in: ["generate", "deep-check"] }, createdAt: { gte: monthStart() } },
  });
}

/**
 * Takes one of this month's runs BEFORE the model is called, so requests sent
 * at the same time cannot all pass the cap (counting first and recording
 * after let every one of them through). The count and the insert happen under
 * a per-subscriber lock. Returns the run's id, or null when none is left. The
 * caller fills the row in when the model answers, or gives it back with
 * releaseRun() when it fails.
 */
export async function reserveRun(
  studentId: string,
  cap: number,
  run: { kind: "generate" | "deep-check"; title: string; input: string; promptId?: string },
): Promise<{ id: string; used: number } | null> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`toolkit-run:${studentId}`}))`;
    const used = await tx.toolkitRun.count({
      where: { studentId, kind: { in: ["generate", "deep-check"] }, createdAt: { gte: monthStart() } },
    });
    if (used >= cap) return null;
    const row = await tx.toolkitRun.create({ data: { studentId, output: "", ...run }, select: { id: true } });
    return { id: row.id, used: used + 1 };
  });
}

/** A run whose model call failed is not counted. Never throws. */
export async function releaseRun(id: string): Promise<void> {
  await prisma.toolkitRun.delete({ where: { id } }).catch(() => {});
}
