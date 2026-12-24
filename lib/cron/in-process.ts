// The scheduled jobs, run inside the always-on server (Reserved VM) instead
// of separate Replit Scheduled Deployments.
//
// Why: each Scheduled Deployment run is billed compute of its own, and jobs
// every 15 minutes at different times kept the production database awake
// almost all day (Replit bills the database for every hour it is awake; it
// sleeps after 5 idle minutes). Here every job due runs in ONE batch at
// minute 7 of each hour, so the database wakes once an hour for jobs, and the
// server it runs in is already paid for.
//
// On only when CRON_IN_PROCESS=1 (a Replit Secret), so it never doubles up
// with Scheduled Deployments still running: turn this on and delete those.
// Each job is the same HTTP endpoint scripts/cron.mjs calls, with the same
// CRON_SECRET, so a job behaves exactly as before. Every job is idempotent.

// `off`: not run unless switched on in Settings > Hosting usage (then at the cadence given).
type Cadence = ({ hourly: true } | { everyHours: number; offset?: number } | { dailyAt: number }) & { off?: boolean };

/** Job name, endpoint, cadence (UTC). */
export const PLAN: Array<[string, string, Cadence]> = [
  // Every hour (were every 15 minutes: an hour's delay is fine for each).
  // Daily safety net: each timed exam is swept a minute after its own
  // deadline by a timer the server sets when it starts (lib/learn/exam-timers.ts).
  ["exams", "/api/cron/exam-sweep", { dailyAt: 3 }],
  ["blueprints", "/api/cron/blueprints", { hourly: true }],
  // Off by default (no live sessions running yet); hourly once switched on.
  ["live", "/api/cron/live", { hourly: true, off: true }],
  ["comms", "/api/cron/comms", { hourly: true }],
  // Off by default: every lesson video is made. New or edited lessons get
  // theirs from Admin › Videos ("Make next video now", "Generate").
  ["videos", "/api/cron/videos", { hourly: true, off: true }],
  // Every 3 hours (owner's choice): a cart reminder is not urgent.
  ["carts", "/api/cron/cart-reminders", { everyHours: 3, offset: 1 }],
  // Off until the first Readiness Monitor subscriber, who switches it on
  // (daily: each subscriber is rescanned weekly) — lib/monitor/billing.ts.
  ["monitor", "/api/cron/monitor-scans", { dailyAt: 3, off: true }],
  // Off for now (owner's choice, December 2026); switch on in Hosting usage.
  ["cohorts", "/api/cron/cohorts", { hourly: true, off: true }],
  ["reminders", "/api/cron/reminders", { hourly: true }],
  ["scanner", "/api/cron/scanner", { hourly: true }],
  // Off for now (owner's choice, December 2026); switch on in Hosting usage.
  ["pm", "/api/cron/pm", { hourly: true, off: true }],
  // Every 6 hours.
  // Off by default: the owner publishes AI Times by hand ("Refresh now").
  ["news", "/api/blog/auto-refresh", { everyHours: 6, off: true }],
  // Off: runs by itself when an article or course is saved (lib/i18n/translate-on-demand.ts).
  ["translate", "/api/cron/translate", { everyHours: 6, offset: 3, off: true }],
  // Daily, at 03:07 UTC (night in the Americas, early morning in Africa).
  ["teams", "/api/cron/teams", { dailyAt: 3 }],
  ["recaps", "/api/cron/recaps", { dailyAt: 3 }],
  // Off until the first sponsor, gift or awarded scholarship, which switches
  // it on (daily) by itself — lib/learn/scholarship/job-switch.ts.
  ["scholarship", "/api/cron/scholarship", { dailyAt: 3, off: true }],
  ["maintenance", "/api/cron/maintenance", { dailyAt: 3 }],
];

export const TICK_MINUTE = 7;

// ── Admin control (Settings > Hosting usage) ────────────────────────────────
// Each job can be set to run hourly, every 3 or 6 hours, daily or not at all.
// Saved in AdminSettings ("cron_plan"), loaded once at start and on every save.

export const CHOICES = ["hourly", "3h", "6h", "daily", "off"] as const;
export type Choice = (typeof CHOICES)[number];
export const CRON_PLAN_KEY = "cron_plan";
const gc = globalThis as unknown as { __tibCronPlan?: Record<string, Choice> };
export function setCronOverrides(o: Record<string, Choice>): void {
  gc.__tibCronPlan = o;
}
export const cronOverrides = (): Record<string, Choice> => gc.__tibCronPlan ?? {};

/** The default choice a job has (from PLAN). */
export function defaultChoice(c: Cadence): Choice {
  if (c.off) return "off";
  if ("hourly" in c) return "hourly";
  if ("everyHours" in c) return c.everyHours === 3 ? "3h" : "6h";
  return "daily";
}

/** The cadence a job runs at now: the admin's choice, else its default. null: off. */
export function effectiveCadence(name: string, c: Cadence): Cadence | null {
  const o = cronOverrides()[name];
  if (!o) return c.off ? null : c;
  if (o === "off") return null;
  if (o === "hourly") return { hourly: true };
  if (o === "3h") return { everyHours: 3, offset: "everyHours" in c ? (c.offset ?? 0) % 3 : 0 };
  if (o === "6h") return { everyHours: 6, offset: "everyHours" in c ? c.offset ?? 0 : 0 };
  return { dailyAt: "dailyAt" in c ? c.dailyAt : 3 };
}

export function dueAt(hourUtc: number, c: Cadence): boolean {
  if ("hourly" in c) return true;
  if ("everyHours" in c) return (hourUtc - (c.offset ?? 0) + 24) % c.everyHours === 0;
  return hourUtc === c.dailyAt;
}

type CronState = { started: boolean; running: boolean; last: { at: string; results: string[] } | null; lastHour?: string };
/** Runs one job now (admin "Run now"). */
export async function runJobNow(name: string): Promise<string> {
  const job = PLAN.find((p) => p[0] === name);
  const secret = process.env.CRON_SECRET;
  if (!job) return `${name} unknown`;
  if (!secret) return `${name} needs CRON_SECRET`;
  const t0 = Date.now();
  try {
    const res = await fetch(`http://127.0.0.1:${Number(process.env.SERVE_PORT) || 5000}${job[1]}`, { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(300_000) });
    const body = await res.text().catch(() => "");
    return `${name} ${res.status} ${Math.round((Date.now() - t0) / 1000)}s ${body.slice(0, 160)}`;
  } catch (err) {
    return `${name} FAILED ${err instanceof Error ? err.message.slice(0, 80) : String(err)}`;
  }
}

/** Another batch is still running (the timer and /api/cron/run share one lock). */
export class CronRunInProgressError extends Error {
  constructor() {
    super("A scheduled batch is already running");
    this.name = "CronRunInProgressError";
  }
}

/**
 * Runs every job due at `hourUtc`, one after another. Returns one line per job.
 * Used by the in-server timer (CRON_IN_PROCESS=1) and by /api/cron/run (an
 * outside scheduler). One batch at a time, and one per UTC hour: when both
 * fire in the same hour, the second answers "already ran" without running.
 */
export async function runDueJobs(hourUtc: number, base: string, secret: string, fetchImpl: typeof fetch = fetch): Promise<string[]> {
  const state = (g.__tibCron ??= { started: false, running: false, last: null });
  if (state.running) throw new CronRunInProgressError();
  // The owner's schedule could not be read at start (database busy): read it
  // now. Without it nothing runs: the defaults may be jobs they switched off.
  if (!gc.__tibCronPlan) {
    const { loadCronPlan } = await import("./plan-store");
    await loadCronPlan();
    if (state.running) throw new CronRunInProgressError();
  }
  const hourKey = `${new Date().toISOString().slice(0, 11)}${String(hourUtc).padStart(2, "0")}`;
  if (state.lastHour === hourKey) return [`already ran at ${hourKey}Z`];
  state.running = true;
  state.lastHour = hourKey;
  const results: string[] = [];
  try {
    for (const [name, path, base0] of PLAN) {
      const cadence = effectiveCadence(name, base0);
      if (!cadence || !dueAt(hourUtc, cadence)) continue;
      const t0 = Date.now();
      try {
        const res = await fetchImpl(base + path, { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(300_000) });
        await res.arrayBuffer().catch(() => null);
        results.push(`${name} ${res.status} ${Math.round((Date.now() - t0) / 1000)}s`);
      } catch (err) {
        results.push(`${name} FAILED ${err instanceof Error ? err.message.slice(0, 80) : String(err)}`);
      }
    }
    state.last = { at: new Date().toISOString(), results };
    console.log(`[cron] ${new Date().toISOString().slice(0, 16)}Z ${results.join(" · ") || "nothing due"}`);
  } finally {
    state.running = false;
  }
  return results;
}

const g = globalThis as unknown as { __tibCron?: CronState };

/** For the admin (Hosting usage): whether the schedule runs here, and its last batch. */
export function cronStatus(): { enabled: boolean; started: boolean; last: CronState["last"] } {
  const s = g.__tibCron;
  return { enabled: process.env.CRON_IN_PROCESS === "1", started: !!s?.started, last: s?.last ?? null };
}

export function startInProcessCron(): void {
  if (process.env.CRON_IN_PROCESS !== "1") return;
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron] CRON_IN_PROCESS=1 but CRON_SECRET is not set: scheduled jobs are off");
    return;
  }
  const state = (g.__tibCron ??= { started: false, running: false, last: null });
  if (state.started) return;
  state.started = true;
  const base = `http://127.0.0.1:${Number(process.env.SERVE_PORT) || 5000}`;

  const run = async () => {
    try {
      await runDueJobs(new Date().getUTCHours(), base, secret);
    } catch (err) {
      if (!(err instanceof CronRunInProgressError)) console.error("[cron] batch failed", err);
    }
  };

  const schedule = () => {
    const now = new Date();
    const next = new Date(now);
    next.setUTCMinutes(TICK_MINUTE, 0, 0);
    if (next <= now) next.setUTCHours(next.getUTCHours() + 1);
    setTimeout(() => {
      void run();
      schedule();
    }, next.getTime() - now.getTime()).unref();
  };
  schedule();
  console.log(`[cron] in-process schedule on: jobs run at minute ${TICK_MINUTE} of each hour (UTC)`);
}
