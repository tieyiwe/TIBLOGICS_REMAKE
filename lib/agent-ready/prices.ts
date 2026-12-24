// AI Agent Readiness prices, from the server's settings (never the request).
// Admin > AI Agent Readiness can change them (lib/agent-ready/settings.ts):
// a saved value wins over the Replit Secret below, which is the default.
//
//   AGENT_READY_REPORT_CENTS  full report, default 2500 ($25; "0" takes it off sale)
//   AGENT_READY_KIT_CENTS     fix kit, default 5000 ($50); after the report, the difference
//   AGENT_READY_SCAN_CENTS    a new scan of a site already checked, default 500 ($5; the first is free)
//   AGENT_READY_REUSE_HOURS   the same site again within this many hours shows the last result (default 24)

export type Tier = "free" | "report" | "kit";
export type Buy = "report" | "kit";

/** Values saved in admin (loaded once at start and on every save). */
export interface AgentSettings {
  reportCents?: number;
  kitCents?: number;
  scanCents?: number;
  reuseHours?: number;
  /** false: every scan is paid, including the first. */
  freeFirstScan?: boolean;
  /** Where buyers write for help (the PDF's "Email us" button). */
  helpEmail?: string;
  /** The number buyers can text for help (the PDF's "Text us" button); empty hides it. */
  helpPhone?: string;
  /** Regular prices: charged once the holiday price ends (reportCents and kitCents are the holiday prices). */
  regularReportCents?: number;
  regularKitCents?: number;
  /** Last day of the holiday price (YYYY-MM-DD, New York); "" = no holiday price, the regular prices apply. */
  promoLastDay?: string;
}
const g = globalThis as unknown as { __agentReadySettings?: AgentSettings };
export function setAgentSettingsCache(s: AgentSettings): void {
  g.__agentReadySettings = s;
}
const saved = (): AgentSettings => g.__agentReadySettings ?? {};

function cents(name: string, fallback: number, key?: "reportCents" | "kitCents" | "scanCents"): number | null {
  const v = key ? saved()[key] : undefined;
  if (typeof v === "number") return v === 0 ? null : Number.isInteger(v) && v >= 100 ? v : null;
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 100 ? n : null;
}
/** The holiday prices as set (the "Full report" and "Fix kit" fields in admin). */
export const promoReportCents = () => cents("AGENT_READY_REPORT_CENTS", 2500, "reportCents");
export const promoKitCents = () => cents("AGENT_READY_KIT_CENTS", 5000, "kitCents");

// ── Holiday price ──────────────────────────────────────────────────────────
// Until the end of its last day (midnight, New York) the holiday prices
// above are charged, shown with the regular price crossed out and a
// countdown. After that the regular prices apply everywhere at once (pages,
// checkout, Stripe), with nothing to change by hand.

const DEFAULT_LAST_DAY = "2026-12-31";
function regular(key: "regularReportCents" | "regularKitCents", fallback: number): number | null {
  const v = saved()[key];
  if (typeof v === "number") return v === 0 ? null : Number.isInteger(v) && v >= 100 ? v : null;
  return fallback;
}
export const regularReportCents = () => regular("regularReportCents", 7799);
export const regularKitCents = () => regular("regularKitCents", 29999);
export const promoLastDay = (): string => {
  const v = saved().promoLastDay;
  return typeof v === "string" ? v : DEFAULT_LAST_DAY;
};

/** Midnight in New York at the end of `day` (YYYY-MM-DD): the instant the holiday price ends. */
export function endOfDayNewYork(day: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  const next = Date.UTC(+m[1], +m[2] - 1, +m[3] + 1); // next day, 00:00 UTC
  // New York's offset that night (EST -5 or EDT -4).
  const part = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" }).formatToParts(new Date(next + 5 * 3_600_000)).find((x) => x.type === "timeZoneName")?.value ?? "GMT-5";
  const off = Number(/GMT([+-]\d+)/.exec(part)?.[1] ?? -5);
  return new Date(next - off * 3_600_000);
}

/** When the holiday price ends, while it is on; null when it is not running. */
export function promoEndsAt(now = Date.now()): Date | null {
  const end = endOfDayNewYork(promoLastDay());
  return end && end.getTime() > now ? end : null;
}

/** The holiday price's end, when it is running and lowers at least one price; else null. */
export function promoRunning(now = Date.now()): Date | null {
  const end = promoEndsAt(now);
  if (!end) return null;
  const lower = (p: number | null, r: number | null) => p != null && r != null && p < r;
  return lower(promoReportCents(), regularReportCents()) || lower(promoKitCents(), regularKitCents()) ? end : null;
}

/** What is charged now: the holiday price while it runs (when lower), else the regular one. */
function current(promo: number | null, reg: number | null): number | null {
  if (promoEndsAt() && promo != null && (reg == null || promo < reg)) return promo;
  return reg ?? promo;
}
export const reportCents = () => current(promoReportCents(), regularReportCents());
export const kitCents = () => current(promoKitCents(), regularKitCents());

/** What a buyer would pay at regular prices (for the crossed-out price). */
export function regularPriceFor(tier: Tier, buy: Buy): number | null {
  const report = regularReportCents();
  const kit = regularKitCents();
  if (buy === "report") return tier === "free" ? report : null;
  if (!kit || tier === "kit") return null;
  if (tier === "report") return report ? Math.max(100, kit - report) : kit;
  return kit;
}
/** A new scan of a site that was already checked (the first one is free). */
export const scanCents = () => cents("AGENT_READY_SCAN_CENTS", 500, "scanCents");
/** Whether the first scan of a site is free (default yes). */
export const freeFirstScan = () => saved().freeFirstScan !== false;
/** A site checked again within this many hours gets the last result again, not a new scan. */
export function reuseHours(): number {
  const v = saved().reuseHours;
  if (typeof v === "number" && v >= 0 && v <= 24 * 30) return v;
  const n = Number(process.env.AGENT_READY_REUSE_HOURS);
  return Number.isFinite(n) && n >= 0 && n <= 24 * 30 ? n : 24;
}

/** The address behind "Email us" in the buyer's PDF and email. */
export const helpEmail = () => saved().helpEmail || process.env.AGENT_READY_HELP_EMAIL || "info@tiblogics.com";
/** The number behind "Text us"; "" when none is set (the button is then left out). */
export function helpPhone(): string {
  const v = saved().helpPhone;
  if (typeof v === "string") return v;
  return process.env.AGENT_READY_HELP_PHONE ?? "+1 301 842 7136";
}

/** What a buyer pays now for `buy`, given what they already have. null: not on sale or nothing to buy. */
export function priceFor(tier: Tier, buy: Buy): number | null {
  const report = reportCents();
  const kit = kitCents();
  if (buy === "report") return tier === "free" ? report : null;
  if (!kit || tier === "kit") return null;
  if (tier === "report") return report ? Math.max(100, kit - report) : kit;
  return kit;
}
