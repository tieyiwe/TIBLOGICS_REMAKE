import prisma from "@/lib/prisma";
import { ensureNudgeTables } from "./db";

// Admin › ARFA › Progress: per-track progress and completions, recent
// completions, and learners who have gone quiet. Read straight from lesson
// progress, points and certificates (no extra tracking). A track counts as
// completed when every one of its lessons has been completed.

export interface TrackStat {
  trackId: string;
  slug: string;
  title: string;
  lessons: number;
  started: number;
  inProgress: number;
  completed: number;
  certificates: number;
  avgPercent: number;
  stalled: number;
}

export interface Completion {
  studentId: string;
  name: string;
  email: string;
  track: string;
  at: Date;
  certified: boolean;
}

export interface StalledRow {
  studentId: string;
  name: string;
  email: string;
  track: string;
  percent: number;
  lastActive: Date;
  nudges: number;
  lastNudge: Date | null;
}

export interface ProgressOverview {
  tracks: TrackStat[];
  completions: Completion[];
  stalled: StalledRow[];
  totals: { activeWeek: number; inProgress: number; completed: number; completed30: number; certificates30: number; stalled: number; nudges30: number; back30: number };
}

export async function progressOverview(stallDays: number): Promise<ProgressOverview> {
  await ensureNudgeTables();
  const since30 = new Date(Date.now() - 30 * 86_400_000);
  const stallCut = new Date(Date.now() - stallDays * 86_400_000);
  const [tracks, lessonCounts, perStudent, lastAct, certs, nudges, activeWeek] = await Promise.all([
    prisma.learnTrack.findMany({ where: { status: "live" }, orderBy: { sortOrder: "asc" }, select: { id: true, slug: true, title: true } }),
    prisma.$queryRawUnsafe<{ trackId: string; n: bigint }[]>(
      `SELECT m."trackId", count(*) AS n FROM "Lesson" l JOIN "LearnModule" m ON m."id" = l."moduleId" GROUP BY m."trackId"`,
    ),
    prisma.$queryRawUnsafe<{ trackId: string; studentId: string; done: bigint; last: Date }[]>(
      `SELECT m."trackId", lp."studentId", count(*) AS done, max(lp."completedAt") AS last
       FROM "LessonProgress" lp JOIN "Lesson" l ON l."id" = lp."lessonId" JOIN "LearnModule" m ON m."id" = l."moduleId"
       GROUP BY m."trackId", lp."studentId"`,
    ),
    prisma.$queryRawUnsafe<{ studentId: string; last: Date }[]>(
      `SELECT x."studentId", max(x.at) AS last FROM (
         SELECT "studentId", "completedAt" AS at FROM "LessonProgress"
         UNION ALL SELECT "studentId", "createdAt" AS at FROM "PointsLedger"
       ) x GROUP BY x."studentId"`,
    ),
    prisma.learnCertificate.findMany({ where: { revoked: false }, select: { studentId: true, trackId: true, issuedAt: true } }),
    prisma.$queryRawUnsafe<{ studentId: string; n: bigint; last: Date }[]>(
      `SELECT "studentId", count(*) AS n, max("sentAt") AS last FROM "LearnStallNudge" GROUP BY "studentId"`,
    ),
    prisma.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT count(DISTINCT "studentId") AS n FROM (
         SELECT "studentId" FROM "LessonProgress" WHERE "completedAt" > now() - interval '7 days'
         UNION ALL SELECT "studentId" FROM "PointsLedger" WHERE "createdAt" > now() - interval '7 days'
       ) x`,
    ),
  ]);
  const total = new Map(lessonCounts.map((r) => [r.trackId, Number(r.n)]));
  const last = new Map(lastAct.map((r) => [r.studentId, new Date(r.last)]));
  const certSet = new Set(certs.map((c) => `${c.studentId}|${c.trackId}`));
  const nudgeBy = new Map(nudges.map((r) => [r.studentId, { n: Number(r.n), last: new Date(r.last) }]));
  const trackTitle = new Map(tracks.map((t) => [t.id, t.title]));

  const stats = new Map<string, TrackStat>(
    tracks.map((t) => [t.id, { trackId: t.id, slug: t.slug, title: t.title, lessons: total.get(t.id) ?? 0, started: 0, inProgress: 0, completed: 0, certificates: 0, avgPercent: 0, stalled: 0 }]),
  );
  const pctSum = new Map<string, number>();
  const completionRows: { studentId: string; trackId: string; at: Date }[] = [];
  const stalledBest = new Map<string, { trackId: string; percent: number }>();
  for (const r of perStudent) {
    const st = stats.get(r.trackId);
    if (!st || st.lessons === 0) continue;
    const done = Math.min(Number(r.done), st.lessons);
    const pct = Math.round((done / st.lessons) * 100);
    st.started++;
    pctSum.set(r.trackId, (pctSum.get(r.trackId) ?? 0) + pct);
    if (done >= st.lessons) {
      st.completed++;
      completionRows.push({ studentId: r.studentId, trackId: r.trackId, at: new Date(r.last) });
    } else {
      st.inProgress++;
      const lastActive = last.get(r.studentId);
      if (lastActive && lastActive < stallCut && !certSet.has(`${r.studentId}|${r.trackId}`)) {
        st.stalled++;
        const best = stalledBest.get(r.studentId);
        if (!best || pct > best.percent) stalledBest.set(r.studentId, { trackId: r.trackId, percent: pct });
      }
    }
  }
  for (const c of certs) {
    const st = stats.get(c.trackId);
    if (st) st.certificates++;
  }
  for (const st of stats.values()) st.avgPercent = st.started ? Math.round((pctSum.get(st.trackId) ?? 0) / st.started) : 0;

  // People for the two lists (one query).
  completionRows.sort((a, b) => b.at.getTime() - a.at.getTime());
  const recent = completionRows.slice(0, 20);
  const stalledIds = [...stalledBest.keys()];
  const people = await prisma.student.findMany({
    where: { id: { in: [...new Set([...recent.map((r) => r.studentId), ...stalledIds])] } },
    select: { id: true, name: true, email: true },
  });
  const who = new Map(people.map((p) => [p.id, p]));

  const completions: Completion[] = recent.flatMap((r) => {
    const p = who.get(r.studentId);
    return p ? [{ studentId: r.studentId, name: p.name, email: p.email, track: trackTitle.get(r.trackId) ?? "", at: r.at, certified: certSet.has(`${r.studentId}|${r.trackId}`) }] : [];
  });
  const stalled: StalledRow[] = stalledIds
    .flatMap((id) => {
      const p = who.get(id);
      const b = stalledBest.get(id)!;
      const n = nudgeBy.get(id);
      return p ? [{ studentId: id, name: p.name, email: p.email, track: trackTitle.get(b.trackId) ?? "", percent: b.percent, lastActive: last.get(id)!, nudges: n?.n ?? 0, lastNudge: n?.last ?? null }] : [];
    })
    .sort((a, b) => b.percent - a.percent || b.lastActive.getTime() - a.lastActive.getTime());

  // Came back after an email: active again after their last nudge (30 days).
  const back30 = nudges.filter((n) => new Date(n.last) > since30 && (last.get(n.studentId)?.getTime() ?? 0) > new Date(n.last).getTime()).length;
  const nudges30 = Number(
    (await prisma.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM "LearnStallNudge" WHERE "sentAt" > now() - interval '30 days'`))[0]?.n ?? 0,
  );
  const all = [...stats.values()];
  return {
    tracks: all,
    completions,
    stalled,
    totals: {
      activeWeek: Number(activeWeek[0]?.n ?? 0),
      inProgress: all.reduce((s, x) => s + x.inProgress, 0),
      completed: all.reduce((s, x) => s + x.completed, 0),
      completed30: completionRows.filter((r) => r.at > since30).length,
      certificates30: certs.filter((c) => c.issuedAt > since30).length,
      stalled: stalledBest.size,
      nudges30,
      back30,
    },
  };
}
