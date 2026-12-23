import { randomBytes } from "crypto";
import prisma from "@/lib/prisma";
import { arfaMailer } from "@/lib/resend";
import { LEARN_SITE, learnEmailEsc, learnEmailP, learnEmailShell } from "@/lib/learn/emails";
import { translator } from "@/lib/learn/i18n";
import { fmtMinutes } from "@/lib/learn/format";
import { getAllTrackProgress } from "@/lib/learn/progress";
import { canAccessTrack, getAccess } from "@/lib/learn/session";
import { unsubscribeToken } from "@/lib/learn/inbox/unsubscribe";
import { ensureAccountTables } from "@/lib/learn/account-status/db";
import { ensureNudgeTables } from "./db";
import { getNudgeSettings, type NudgeSettings } from "./settings";

// "Come back" emails: a learner who started a track and has done no learning
// (lessons, checks, quizzes, labs: anything that earns points) for the set
// number of days gets a short, warm email about the track they are furthest
// into, with their next lesson. At most `max` emails per quiet spell, spaced
// `repeatDays` apart; coming back resets the count, and they stop for good
// with the unsubscribe link. Never to suspended or deleted accounts, people
// who opted out of ARFA emails, learners under 18 (their parents get their own
// updates), or about a track they can no longer open. Runs hourly with the
// study reminders (app/api/cron/reminders) and on demand (cron "nudges").

/** Quiet spells older than this are not chased (people long gone). */
const LOOKBACK_DAYS = 90;
/** Emails per run, so a first run after deploy is spread over hours. */
const PER_RUN = 60;
/** Learners looked at per run: many have nothing to be reminded of, and must not hide the next ones. */
const SCAN = 400;

export interface StalledLearner {
  studentId: string;
  name: string;
  email: string;
  locale: string;
  lastActive: Date;
  sentThisSpell: number;
}

export interface NudgeReport {
  enabled: boolean;
  candidates: number;
  sent: number;
  skipped: number;
  errors: string[];
}

/** Learners due an email now, by the settings (most recently active first). */
export async function dueLearners(s: NudgeSettings, limit = PER_RUN): Promise<StalledLearner[]> {
  await Promise.all([ensureNudgeTables(), ensureAccountTables()]);
  const rows = await prisma.$queryRawUnsafe<
    { id: string; name: string; email: string; locale: string; last: Date; sent: bigint }[]
  >(
    `WITH act AS (
       SELECT s."id", s."name", s."email", s."locale", s."birthYear",
              GREATEST(
                COALESCE((SELECT max(lp."completedAt") FROM "LessonProgress" lp WHERE lp."studentId" = s."id"), 'epoch'::timestamp),
                COALESCE((SELECT max(pl."createdAt") FROM "PointsLedger" pl WHERE pl."studentId" = s."id"), 'epoch'::timestamp)
              ) AS last
       FROM "Student" s
       WHERE EXISTS (SELECT 1 FROM "LessonProgress" lp WHERE lp."studentId" = s."id")
     )
     SELECT a."id", a."name", a."email", a."locale", a.last,
            (SELECT count(*) FROM "LearnStallNudge" n WHERE n."studentId" = a."id" AND n."sentAt" > a.last) AS sent
     FROM act a
     LEFT JOIN "LearnerAccount" la ON la."studentId" = a."id"
     WHERE a.last < now() - make_interval(days => $1::int)
       AND a.last > now() - make_interval(days => $2::int)
       AND COALESCE(la."status", 'active') = 'active'
       AND la."deletedAt" IS NULL
       AND NOT COALESCE(la."marketingOptOut", false)
       AND (a."birthYear" IS NULL OR a."birthYear" <= EXTRACT(YEAR FROM now())::int - 18)
       AND (SELECT count(*) FROM "LearnStallNudge" n WHERE n."studentId" = a."id" AND n."sentAt" > a.last) < $3::int
       AND NOT EXISTS (SELECT 1 FROM "LearnStallNudge" n WHERE n."studentId" = a."id" AND n."sentAt" > now() - make_interval(days => $4::int))
     ORDER BY a.last DESC
     LIMIT $5::int`,
    s.days,
    LOOKBACK_DAYS,
    s.max,
    s.repeatDays,
    limit,
  );
  return rows.map((r) => ({ studentId: r.id, name: r.name, email: r.email, locale: r.locale, lastActive: new Date(r.last), sentThisSpell: Number(r.sent) }));
}

/** The track to mention: open, started, unfinished, no certificate yet; the furthest along. */
async function stalledTrack(studentId: string) {
  const [all, access, certs] = await Promise.all([
    getAllTrackProgress(studentId),
    getAccess(studentId),
    prisma.learnCertificate.findMany({ where: { studentId, revoked: false }, select: { trackId: true } }),
  ]);
  const certified = new Set(certs.map((c) => c.trackId));
  const open = all.filter(
    (x) => x.progress.completedLessons > 0 && x.progress.percent < 100 && x.progress.nextLessonId && !certified.has(x.track.id) && canAccessTrack(access, x.track.id),
  );
  open.sort((a, b) => b.progress.percent - a.progress.percent);
  return open[0] ?? null;
}

/** Sends one learner their next email. True when sent. */
export async function nudgeLearner(l: StalledLearner, step: number): Promise<boolean> {
  const pick = await stalledTrack(l.studentId);
  if (!pick) return false;
  const { track, progress } = pick;
  const lesson = progress.nextLessonId ? await prisma.lesson.findUnique({ where: { id: progress.nextLessonId }, select: { title: true } }) : null;
  const t = translator(l.locale === "fr" ? "fr" : "en");
  const n = Math.min(3, Math.max(1, step));
  const first = (l.name || "").trim().split(/\s+/)[0] || (l.locale === "fr" ? "là" : "there");
  const vars = { track: track.title, name: learnEmailEsc(first), percent: progress.percent, done: progress.completedLessons, total: progress.totalLessons };
  const strong = (v: string) => `<strong style="color:#131A1B;">${learnEmailEsc(v)}</strong>`;
  const unsub = `${LEARN_SITE}/learn/unsubscribe?t=${encodeURIComponent(unsubscribeToken(l.studentId))}`;
  const body =
    learnEmailP(t(`learn.nudge.${n}.body`, { ...vars, track: strong(track.title) })) +
    (lesson ? learnEmailP(t("learn.nudge.next", { lesson: strong(lesson.title) })) : "") +
    (progress.minutesRemaining > 0 ? learnEmailP(t("learn.nudge.left", { time: fmtMinutes(t, progress.minutesRemaining) })) : "") +
    learnEmailP(`<span style="font-size:12px;">${t("learn.nudge.why")} <a href="${unsub}" style="color:#8A9BA0;">${t("learn.nudge.stop")}</a></span>`);
  // Claimed first: an overlapping run cannot send the same step twice.
  const id = randomBytes(12).toString("hex");
  await prisma.$executeRawUnsafe(`INSERT INTO "LearnStallNudge" ("id", "studentId", "trackId", "step") VALUES ($1, $2, $3, $4)`, id, l.studentId, track.id, n);
  try {
    await arfaMailer.emails.send({
      to: l.email,
      subject: t(`learn.nudge.${n}.subject`, { track: track.title }),
      html: learnEmailShell(t, t(`learn.nudge.${n}.title`, { name: learnEmailEsc(first) }), body, {
        href: `${LEARN_SITE}/learn/lesson/${progress.nextLessonId}`,
        label: `${t("learn.nudge.cta", { track: learnEmailEsc(track.title) })} →`,
      }),
      headers: { "List-Unsubscribe": `<${unsub}>` },
    });
    return true;
  } catch (err) {
    await prisma.$executeRawUnsafe(`DELETE FROM "LearnStallNudge" WHERE "id" = $1`, id).catch(() => {});
    throw err;
  }
}

/** The scheduled run. Never throws. */
export async function runNudges(): Promise<NudgeReport> {
  const report: NudgeReport = { enabled: false, candidates: 0, sent: 0, skipped: 0, errors: [] };
  try {
    const s = await getNudgeSettings();
    report.enabled = s.enabled;
    if (!s.enabled) return report;
    const due = await dueLearners(s, SCAN);
    report.candidates = due.length;
    for (const l of due) {
      if (report.sent >= PER_RUN) break;
      try {
        if (await nudgeLearner(l, l.sentThisSpell + 1)) report.sent++;
        else report.skipped++;
      } catch (err) {
        report.errors.push(err instanceof Error ? err.message.slice(0, 160) : String(err));
      }
    }
  } catch (err) {
    report.errors.push(err instanceof Error ? err.message.slice(0, 200) : String(err));
  }
  return report;
}
