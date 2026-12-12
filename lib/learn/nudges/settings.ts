import prisma from "@/lib/prisma";

// The admin's settings for "come back" emails (Admin › ARFA › Progress),
// kept in AdminSettings under one key.
export interface NudgeSettings {
  /** Send the emails at all. */
  enabled: boolean;
  /** Days without learning before the first email. */
  days: number;
  /** Days between one email and the next. */
  repeatDays: number;
  /** Emails per quiet spell (1 to 3); counting restarts when the learner comes back. */
  max: number;
}

export const NUDGE_DEFAULTS: NudgeSettings = { enabled: true, days: 7, repeatDays: 7, max: 3 };
const KEY = "learn_stall_nudges";

const int = (v: unknown, min: number, max: number, def: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

export function cleanNudgeSettings(input: Partial<Record<keyof NudgeSettings, unknown>>): NudgeSettings {
  return {
    enabled: typeof input.enabled === "boolean" ? input.enabled : NUDGE_DEFAULTS.enabled,
    days: int(input.days, 2, 60, NUDGE_DEFAULTS.days),
    repeatDays: int(input.repeatDays, 2, 60, NUDGE_DEFAULTS.repeatDays),
    max: int(input.max, 1, 3, NUDGE_DEFAULTS.max),
  };
}

export async function getNudgeSettings(): Promise<NudgeSettings> {
  try {
    const row = await prisma.adminSettings.findUnique({ where: { key: KEY } });
    return row ? cleanNudgeSettings(JSON.parse(row.value)) : NUDGE_DEFAULTS;
  } catch {
    return NUDGE_DEFAULTS;
  }
}

export async function saveNudgeSettings(s: NudgeSettings): Promise<void> {
  const value = JSON.stringify(cleanNudgeSettings(s));
  await prisma.adminSettings.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}
