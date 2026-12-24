import { firstUnfinishedLesson, quizUnlocked } from "@/lib/learn/progress";
import ModuleLocked from "@/components/learn/ModuleLocked";
import { translatorFor } from "@/lib/i18n/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { canAccessTrack, getAccess, requireMemberPage } from "@/lib/learn/session";
import TrackPaywall from "@/components/learn/TrackPaywall";
import QuizRunner from "@/components/learn/QuizRunner";
import TestOutNotice from "@/components/learn/mastery/TestOutNotice";
import { getLocale } from "@/lib/i18n/server";
import { loadTrackSources, localizedTrack } from "@/lib/i18n/sources/learn";
import { moduleRecap } from "@/lib/learn/recap";
import ModuleRecap from "@/components/learn/recap/ModuleRecap";

export const dynamic = "force-dynamic";

export default async function QuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await requireMemberPage();
  if (!student) redirect("/learn/login");

  const quiz = await prisma.quiz
    .findUnique({
      where: { id },
      select: {
        id: true,
        passScore: true,
        questionsServed: true,
        module: {
          select: {
            id: true,
            title: true,
            track: { select: { id: true, slug: true, title: true, accentColor: true } },
          },
        },
      },
    })
    .catch(() => null);

  if (!quiz) notFound();
  if (!canAccessTrack(await getAccess(student.id), quiz.module.track.id)) {
    return <TrackPaywall trackId={quiz.module.track.id} />;
  }

  // Track and module names come with the track's translation (English meanwhile).
  const locale = await getLocale();
  const [source] = await loadTrackSources({ slug: quiz.module.track.slug });
  const text = source ? (await localizedTrack(source, locale)).text : null;
  const trackTitle = text?.title ?? quiz.module.track.title;
  const moduleTitle = text?.modules[quiz.module.id]?.title ?? quiz.module.title;

  // A module quiz opens once the module's lessons are done.
  if (!(await quizUnlocked(student.id, quiz.id, quiz.module.id))) {
    const t0 = translatorFor(locale);
    const [total, done, next] = await Promise.all([
      prisma.lesson.count({ where: { moduleId: quiz.module.id } }),
      prisma.lessonProgress.count({ where: { studentId: student.id, lesson: { moduleId: quiz.module.id } } }),
      firstUnfinishedLesson(student.id, quiz.module.id),
    ]);
    return (
      <ModuleLocked
        title={t0("labs.locked.title")}
        body={t0("labs.locked.body", { module: moduleTitle, done, total })}
        cta={t0("labs.locked.cta")}
        href={next ? `/learn/lesson/${next}` : null}
        accentColor={quiz.module.track.accentColor}
      />
    );
  }

  const tq = translatorFor(locale);
  const best = await prisma.quizAttempt
    .findFirst({
      where: { studentId: student.id, quizId: id },
      orderBy: { score: "desc" },
      select: { score: true, passed: true },
    })
    .catch(() => null);

  return (
    <div className="mx-auto max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-[var(--ink3)]">
        <Link href={`/learn/track/${quiz.module.track.slug}`} className="hover:text-[var(--ink)]">
          {trackTitle}
        </Link>
        <span className="mx-2" aria-hidden="true">
          /
        </span>
        <span>{moduleTitle}</span>
      </nav>

      <TestOutNotice studentId={student.id} moduleId={quiz.module.id} />

      <ModuleRecap
        items={await moduleRecap(quiz.module.id, locale)}
        accentColor={quiz.module.track.accentColor}
        labels={{ title: tq("learn.recap.moduleTitle"), body: tq("learn.recap.moduleBody"), lessons: tq("learn.recap.lessons") }}
      />

      <QuizRunner
        quizId={quiz.id}
        moduleTitle={moduleTitle}
        passScore={quiz.passScore}
        questionsServed={quiz.questionsServed}
        accentColor={quiz.module.track.accentColor}
        trackSlug={quiz.module.track.slug}
        bestScore={best?.score ?? null}
        alreadyPassed={best?.passed ?? false}
      />
    </div>
  );
}
