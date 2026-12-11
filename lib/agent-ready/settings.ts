import { z } from "zod";
import prisma from "@/lib/prisma";
import { setAgentSettingsCache, type AgentSettings } from "./prices";

// AI Agent Readiness settings edited in admin, stored in one AdminSettings
// row. Loaded once when the server starts (instrumentation.ts) and pushed to
// the in-process cache on every save: no query per request.

export const AGENT_SETTINGS_KEY = "agent_ready_settings";

export const AgentSettingsInput = z.object({
  reportCents: z.number().int().refine((n) => n === 0 || (n >= 100 && n <= 1_000_000)),
  kitCents: z.number().int().refine((n) => n === 0 || (n >= 100 && n <= 1_000_000)),
  scanCents: z.number().int().refine((n) => n === 0 || (n >= 100 && n <= 1_000_000)),
  reuseHours: z.number().int().min(0).max(720),
  freeFirstScan: z.boolean(),
  helpEmail: z.union([z.literal(""), z.string().trim().email().max(120)]).optional(),
  /** Digits, spaces, + ( ) - only: it goes into an sms: link. */
  helpPhone: z.string().trim().regex(/^\+?[0-9 ()-]{0,24}$/).optional(),
  /** Regular prices (after the holiday price ends). */
  regularReportCents: z.number().int().refine((n) => n === 0 || (n >= 100 && n <= 1_000_000)).optional(),
  regularKitCents: z.number().int().refine((n) => n === 0 || (n >= 100 && n <= 1_000_000)).optional(),
  /** Last day of the holiday price, or "" for none. */
  promoLastDay: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
});

export async function loadAgentSettings(): Promise<AgentSettings> {
  const row = await prisma.adminSettings.findUnique({ where: { key: AGENT_SETTINGS_KEY } }).catch(() => null);
  let s: AgentSettings = {};
  try {
    const parsed = AgentSettingsInput.partial().safeParse(row ? JSON.parse(row.value) : {});
    if (parsed.success) s = parsed.data;
  } catch {
    /* keep defaults */
  }
  setAgentSettingsCache(s);
  return s;
}

export async function saveAgentSettings(s: z.infer<typeof AgentSettingsInput>): Promise<void> {
  const value = JSON.stringify(s);
  await prisma.adminSettings.upsert({ where: { key: AGENT_SETTINGS_KEY }, create: { key: AGENT_SETTINGS_KEY, value }, update: { value } });
  setAgentSettingsCache(s);
}
