import prisma from "@/lib/prisma";
import { CHOICES, CRON_PLAN_KEY, PLAN, effectiveCadence, setCronOverrides, type Choice } from "./in-process";

// The admin's job schedule (Settings > Hosting usage), stored in AdminSettings.

export async function loadCronPlan(): Promise<Record<string, Choice>> {
  // A failed read throws: treating it as "nothing saved" would replace the
  // owner's schedule with the defaults. The one already loaded stays in force.
  const [row, offOnce] = await Promise.all([
    prisma.adminSettings.findUnique({ where: { key: CRON_PLAN_KEY } }),
    prisma.adminSettings.findUnique({ where: { key: OFF_ONCE_KEY } }),
  ]);
  const out: Record<string, Choice> = {};
  try {
    const raw = row ? (JSON.parse(row.value) as Record<string, unknown>) : {};
    for (const [k, v] of Object.entries(raw)) if (PLAN.some((p) => p[0] === k) && (CHOICES as readonly string[]).includes(String(v))) out[k] = v as Choice;
  } catch {
    /* defaults */
  }
  // One-time change (December 2026, the owner's request): live-session
  // reminders, the AI Times news job, lesson videos, scheduled translation
  // (now run when content is saved), Command Center (pm), cohorts and the
  // Readiness Monitor
  // (until its first subscriber, lib/monitor/billing.ts) are switched off, even
  // where an older saved schedule had them on. Applied once; later choices
  // are kept.
  if (!offOnce) {
    try {
      // The monitor stays as it is if someone already subscribes.
      const subscribers = await prisma.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM "MonitorSubscription" WHERE "status" IN ('active','past_due')`).then((r) => Number(r[0]?.n ?? 0)).catch(() => 0);
      // The scholarship job stays on if anyone already sponsors, gave or holds a scholarship.
      const scholarship = await prisma.$queryRawUnsafe<{ n: bigint }[]>(
        `SELECT (SELECT count(*) FROM "ScholarshipSponsorLead") + (SELECT count(*) FROM "ScholarshipDonation") + (SELECT count(*) FROM "Scholarship") AS n`,
      ).then((r) => Number(r[0]?.n ?? 0)).catch(() => 1);
      const next: Record<string, Choice> = {
        ...out,
        live: "off",
        news: "off",
        videos: "off",
        translate: "off",
        pm: "off",
        cohorts: "off",
        carts: "3h",
        exams: "daily",
        ...(subscribers > 0 ? { monitor: out.monitor ?? "daily" } : { monitor: "off" }),
        ...(scholarship > 0 ? { scholarship: out.scholarship ?? "daily" } : { scholarship: "off" }),
      };
      await saveCronPlan(next);
      await prisma.adminSettings.upsert({ where: { key: OFF_ONCE_KEY }, create: { key: OFF_ONCE_KEY, value: new Date().toISOString() }, update: {} });
      return next;
    } catch {
      /* tried again on the next start */
    }
  }
  setCronOverrides(out);
  return out;
}

const OFF_ONCE_KEY = "cron_plan_off_2026_12";

export async function saveCronPlan(plan: Record<string, Choice>): Promise<void> {
  const value = JSON.stringify(plan);
  await prisma.adminSettings.upsert({ where: { key: CRON_PLAN_KEY }, create: { key: CRON_PLAN_KEY, value }, update: { value } });
  setCronOverrides(plan);
}

/**
 * Switches a job on (at `choice`) if it is off now; does nothing otherwise.
 * Used when the first customer of a feature arrives, so the job that serves
 * them starts by itself (the Readiness Monitor's first subscriber).
 */
export async function switchOnJob(name: string, choice: Choice): Promise<boolean> {
  const job = PLAN.find((p) => p[0] === name);
  if (!job) return false;
  const plan = await loadCronPlan();
  if (effectiveCadence(name, job[2]) !== null) return false;
  await saveCronPlan({ ...plan, [name]: choice });
  return true;
}
