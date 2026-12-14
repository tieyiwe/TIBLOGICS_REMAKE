import prisma from "@/lib/prisma";
import { onTableWrite } from "@/lib/db/write-events";

// Timed final exams are auto-submitted when they run out while the learner
// is away (app/api/cron/exam-sweep). Instead of sweeping every hour, the
// server sets one timer per exam for a minute after its deadline: when an
// exam starts, and for every exam still running when the server starts. The
// daily scheduled sweep stays as a safety net. Started in instrumentation.ts.

const MARGIN_MS = 60_000;
const MAX_TIMERS = 500;
const g = globalThis as unknown as { __tibExamTimers?: Map<string, ReturnType<typeof setTimeout>> };

function arm(id: string, expiresAt: Date) {
  const timers = g.__tibExamTimers!;
  if (timers.has(id) || timers.size >= MAX_TIMERS) return;
  const wait = Math.max(5_000, expiresAt.getTime() - Date.now() + MARGIN_MS);
  // setTimeout's ceiling is ~24.8 days; exams are hours long, the daily sweep covers the rest.
  if (wait > 2 * 86_400_000) return;
  const t = setTimeout(async () => {
    timers.delete(id);
    try {
      const { runJobNow } = await import("@/lib/cron/in-process");
      await runJobNow("exams");
    } catch (err) {
      console.error("[exam-timers]", err);
    }
  }, wait);
  t.unref?.();
  timers.set(id, t);
}

async function armRunning(since?: Date) {
  try {
    const rows = await prisma.finalExamSession.findMany({
      where: { status: "in_progress", ...(since ? { startedAt: { gte: since } } : {}) },
      select: { id: true, expiresAt: true },
      take: MAX_TIMERS,
    });
    for (const r of rows) if (r.expiresAt) arm(r.id, r.expiresAt);
  } catch (err) {
    console.error("[exam-timers] could not read running exams", err);
  }
}

export async function startExamTimers(): Promise<void> {
  if (g.__tibExamTimers) return;
  g.__tibExamTimers = new Map();
  let pending: ReturnType<typeof setTimeout> | null = null;
  onTableWrite((table, sql) => {
    if (table !== "FinalExamSession" || !/^\s*INSERT/i.test(sql)) return;
    if (pending) return;
    // After the insert has committed; a burst of starts is one read.
    pending = setTimeout(() => {
      pending = null;
      void armRunning(new Date(Date.now() - 10 * 60_000));
    }, 2_000);
    pending.unref?.();
  });
  await armRunning();
}
