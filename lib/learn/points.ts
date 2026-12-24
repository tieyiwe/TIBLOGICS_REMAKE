import { cache } from "react";
// Single source of truth for point awards (Part B rule 2).
// The ledger is append-only and awards are idempotent via the
// unique(studentId, source, refId) constraint — never store a mutable total.
import prisma from "@/lib/prisma";
import type { PointSource } from "./types";
import { POINTS_PER_LEVEL } from "./points-shared";

export const POINT_VALUES: Record<PointSource, number> = {
  lesson_complete: 10,
  micro_check_pass: 5,
  quiz_pass: 50,
  quiz_perfect: 75,          // replaces quiz_pass on a first-attempt perfect score
  final_exam_pass: 200,
  final_exam_distinction: 300, // replaces final_exam_pass
  capstone_pass: 300,
  track_complete: 500,
  streak_bonus: 25,
  // Labs carry a per-lab value, passed to awardPoints as an override.
  lab_pass: 40,
  // Learning Studio micro-tools: first completion of a challenge, plus a
  // bonus the first time it is completed with all three stars.
  studio_challenge: 15,
  studio_perfect: 10,
  // The Learning Method: finishing the day's Daily Review (once per day) and a
  // lesson reflection of 15 words or more (once per lesson).
  daily_review: 15,
  reflection: 5,
  // Mastery paths: testing out of a module (refId: the module id). The
  // tested-out lessons themselves award no lesson XP.
  module_tested_out: 30,
  // Community: a helpful capstone peer review, an accepted answer.
  peer_review: 20,
  community_answer: 10,
  // Live expert sessions: attending (joining during the window), once each.
  live_session: 15,
  // Weekly challenge: the graded score (0-30), passed as an override.
  weekly_challenge: 30,
};

export const LEVELS = [
  "Explorer",
  "Practitioner",
  "Implementer",
  "Architect",
  "TIBLOGICS Master",
] as const;

export { POINTS_PER_LEVEL };

export function levelFor(total: number) {
  const idx = Math.min(LEVELS.length - 1, Math.floor(total / POINTS_PER_LEVEL));
  const name = LEVELS[idx];
  const isMax = idx === LEVELS.length - 1;
  const floor = idx * POINTS_PER_LEVEL;
  const next = isMax ? null : (idx + 1) * POINTS_PER_LEVEL;
  const progress = isMax ? 1 : (total - floor) / POINTS_PER_LEVEL;
  return { index: idx, name, floor, next, progress, pointsToNext: next == null ? 0 : next - total };
}

/**
 * Award points once. Safe to call repeatedly — a duplicate
 * (studentId, source, refId) is silently ignored.
 * Returns the points actually awarded (0 if already granted).
 */
export async function awardPoints(
  studentId: string,
  source: PointSource,
  refId: string | null,
  overrideAmount?: number,
): Promise<number> {
  const points = overrideAmount ?? POINT_VALUES[source];
  try {
    // skipDuplicates: an award already made inserts nothing (no error, and no
    // "Unique constraint failed" in the server log hiding real errors).
    const { count } = await prisma.pointsLedger.createMany({
      data: [{ studentId, source, refId, points }],
      skipDuplicates: true,
    });
    return count > 0 ? points : 0;
  } catch {
    return 0;
  }
}

// Cached per request (React cache): the member layout and the page both read it.
// Outside a render (API routes) it is a plain call, so a total read after
// awarding points is always fresh there.
export const getTotalPoints = cache(async (studentId: string): Promise<number> => {
  const agg = await prisma.pointsLedger
    .aggregate({ where: { studentId }, _sum: { points: true } })
    .catch(() => null);
  return agg?._sum.points ?? 0;
});

/**
 * Consecutive days (ending today or yesterday) with at least one completed
 * lesson or a finished Daily Review. Awards a +25 bonus once per completed 7-day run.
 */
export async function computeStreak(studentId: string): Promise<number> {
  // A finished Daily Review keeps the streak alive too (its ledger row is
  // written once per day, when the review is finished).
  const [rows, reviews] = await Promise.all([
    prisma.lessonProgress
      .findMany({
        where: { studentId },
        select: { completedAt: true },
        orderBy: { completedAt: "desc" },
        take: 400,
      })
      .catch(() => []),
    prisma.pointsLedger
      .findMany({
        where: { studentId, source: "daily_review" },
        select: { createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 400,
      })
      .catch(() => []),
  ]);
  if (rows.length === 0 && reviews.length === 0) return 0;

  const dayKey = (d: Date) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x.getTime();
  };
  const days = new Set([...rows.map((r) => dayKey(r.completedAt)), ...reviews.map((r) => dayKey(r.createdAt))]);
  const DAY = 86_400_000;

  const today = dayKey(new Date());
  // Streak may end today or yesterday and still be "live"
  let cursor = days.has(today) ? today : days.has(today - DAY) ? today - DAY : null;
  if (cursor == null) return 0;

  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor -= DAY;
  }

  // Award one bonus per completed 7-day run. The reference carries the day
  // this streak started, so a later streak earns its bonuses again (with only
  // the run number, a learner's first bonus was their last).
  const startDay = new Date(cursor + DAY).toISOString().slice(0, 10);
  const runs = Math.floor(streak / 7);
  for (let i = 1; i <= runs; i++) {
    await awardPoints(studentId, "streak_bonus", `${studentId}:run:${startDay}:${i}`);
  }
  return streak;
}
