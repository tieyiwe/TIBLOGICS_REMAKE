import prisma from "@/lib/prisma";
import { CHOICES, CRON_PLAN_KEY, PLAN, setCronOverrides, type Choice } from "./in-process";

// The admin's job schedule (Settings > Hosting usage), stored in AdminSettings.

export async function loadCronPlan(): Promise<Record<string, Choice>> {
  const row = await prisma.adminSettings.findUnique({ where: { key: CRON_PLAN_KEY } }).catch(() => null);
  const out: Record<string, Choice> = {};
  try {
    const raw = row ? (JSON.parse(row.value) as Record<string, unknown>) : {};
    for (const [k, v] of Object.entries(raw)) if (PLAN.some((p) => p[0] === k) && (CHOICES as readonly string[]).includes(String(v))) out[k] = v as Choice;
  } catch {
    /* defaults */
  }
  setCronOverrides(out);
  return out;
}

export async function saveCronPlan(plan: Record<string, Choice>): Promise<void> {
  const value = JSON.stringify(plan);
  await prisma.adminSettings.upsert({ where: { key: CRON_PLAN_KEY }, create: { key: CRON_PLAN_KEY, value }, update: { value } });
  setCronOverrides(plan);
}
