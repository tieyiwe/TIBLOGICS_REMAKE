import prisma from "@/lib/prisma";
import { isAiBudgetError } from "@/lib/claude";
import { ensureAnswersTables } from "./db";
import { MAX_ATTEMPTS, STALE_MINUTES } from "./config";
import { askClaude } from "./ask-claude";
import { analyzeAnswer } from "./analyze";
import { competitorsOf, domainsOf, visibilityOf } from "./summary";
import { writePlan } from "./report";
import { hostOf } from "./match";
import { emailIfReady } from "./notify";
import type { AnswerResult, AssistantId, StoredResults, StoredSummary } from "./types";

// Runs a check: every question on every available assistant, each answer read
// for who it names. Safe to call from the free check, the webhook and the
// results page at once: the run is claimed in one conditional update.
//
// Answers already stored are kept when a stuck or budget-paused run resumes,
// so a resume never pays twice for the same answer.

const CONCURRENCY = 3;

export type RunOutcome = "done" | "failed" | "busy" | "paused";

const asQuestions = (v: unknown): string[] => (Array.isArray(v) ? v.filter((q): q is string => typeof q === "string") : []);
const asResults = (v: unknown): StoredResults | null =>
  v && typeof v === "object" && Array.isArray((v as StoredResults).answers) ? (v as StoredResults) : null;

/** Claims a check that needs running: new, paid, stuck, or a paid one that failed with tries left. */
async function claim(id: string): Promise<boolean> {
  const now = new Date();
  const stale = new Date(now.getTime() - STALE_MINUTES * 60_000);
  const n = await prisma.answerCheck.updateMany({
    where: {
      id,
      attempts: { lt: MAX_ATTEMPTS },
      OR: [
        { status: { in: ["queued", "paid"] } },
        { status: "running", startedAt: { lt: stale } },
        { status: "failed", kind: "full" },
      ],
    },
    data: { status: "running", startedAt: now, updatedAt: now, attempts: { increment: 1 }, error: null },
  });
  return n.count === 1;
}

async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

/** Finished by the hourly job: the private link is read back from the Stripe checkout (only its hash is stored here). */
async function tokenOfPaid(row: { stripeSessionId: string | null }): Promise<string | null> {
  if (!row.stripeSessionId) return null;
  try {
    const [{ default: stripe }, { tokenFromSession }] = await Promise.all([import("@/lib/stripe"), import("./billing")]);
    return tokenFromSession(await stripe.checkout.sessions.retrieve(row.stripeSessionId));
  } catch (err) {
    console.error("[answers] link for the ready email", err instanceof Error ? err.message : err);
    return null;
  }
}

export async function runCheck(id: string, opts: { token?: string } = {}): Promise<RunOutcome> {
  await ensureAnswersTables();
  if (!(await claim(id))) return "busy";
  const row = await prisma.answerCheck.findUniqueOrThrow({ where: { id } });
  const ref = `answers:${id}`;
  const questions = asQuestions(row.questions);
  // TIBLOGICS runs on Claude only: the assistant checked is Claude (with live web search).
  const assistants: AssistantId[] = ["claude"];
  const kept = (asResults(row.results)?.answers ?? []).filter((a) => a.ok && a.q < questions.length && assistants.includes(a.assistant));
  const answers: AnswerResult[] = [...kept];
  const done = new Set(kept.map((a) => `${a.q}:${a.assistant}`));

  const jobs: Array<{ q: number; assistant: AssistantId }> = [];
  questions.forEach((_, q) => assistants.forEach((assistant) => !done.has(`${q}:${assistant}`) && jobs.push({ q, assistant })));

  // Progress is written after each answer, one write at a time.
  let chain: Promise<unknown> = Promise.resolve();
  const saveProgress = () => {
    const results: StoredResults = { answers: [...answers], assistants };
    chain = chain
      .then(() => prisma.answerCheck.update({ where: { id }, data: { results: JSON.parse(JSON.stringify(results)), updatedAt: new Date() } }))
      .catch((err) => console.error("[answers] progress save", id, err instanceof Error ? err.message : err));
  };
  saveProgress();

  let budgetHit = false;
  await pool(jobs, CONCURRENCY, async ({ q, assistant }) => {
    if (budgetHit) return;
    const question = questions[q];
    try {
      const paid = row.kind === "full";
      const raw = await askClaude(question, row.location, ref, paid);
      const read = await analyzeAnswer(
        { q, assistant, business: row.business, website: row.website, location: row.location, question, text: raw.text, sources: raw.sources },
        ref,
        paid,
      );
      answers.push(read);
    } catch (err) {
      if (isAiBudgetError(err)) {
        budgetHit = true;
        return;
      }
      console.error(`[answers] ${assistant} failed`, id, q, err instanceof Error ? err.message : err);
      answers.push({ q, assistant, ok: false, error: "failed", text: "", sources: [], mentioned: false, position: null, named: [], tone: null, citedDomains: [] });
    }
    saveProgress();
  });
  await chain;

  const results: StoredResults = {
    answers: answers.sort((a, b) => a.q - b.q || (a.assistant === b.assistant ? 0 : a.assistant === "claude" ? -1 : 1)),
    assistants,
  };
  const resultsJson = JSON.parse(JSON.stringify(results));

  if (budgetHit) {
    // A paid report waits for the budget (the attempt is given back); a free check stops here.
    const paid = row.kind === "full";
    await prisma.answerCheck.update({
      where: { id },
      data: {
        status: paid ? "paid" : "failed",
        error: "budget",
        results: resultsJson,
        attempts: paid ? { decrement: 1 } : undefined,
        startedAt: null,
        updatedAt: new Date(),
      },
    });
    return "paused";
  }

  const anyOk = results.answers.some((a) => a.ok);
  if (!anyOk) {
    await prisma.answerCheck.update({
      where: { id },
      data: { status: "failed", error: "failed", results: resultsJson, startedAt: null, updatedAt: new Date() },
    });
    return "failed";
  }

  const competitors = competitorsOf(results.answers);
  const domains = domainsOf(results.answers, hostOf(row.website));
  const prev = (row.summary ?? {}) as unknown as StoredSummary;
  const summary: StoredSummary = { ...visibilityOf(results.answers), domains, reused: false, expectedCents: prev.expectedCents };
  if (row.kind === "full") {
    const plan = await writePlan(
      { id, business: row.business, website: row.website, location: row.location, category: row.category, questions, locale: row.locale === "fr" ? "fr" : "en" },
      results.answers,
      competitors,
      domains,
    );
    summary.plan = plan?.actions ?? null;
    summary.planIntro = plan?.intro ?? null;
  }

  const now = new Date();
  // Refunded while it was running: it stays closed.
  const saved = await prisma.answerCheck.updateMany({
    where: { id, status: { not: "refunded" } },
    data: {
      status: "done",
      error: null,
      results: resultsJson,
      summary: JSON.parse(JSON.stringify(summary)),
      competitors: JSON.parse(JSON.stringify(competitors)),
      completedAt: now,
      updatedAt: now,
    },
  });
  if (saved.count && row.kind === "full") {
    const token = opts.token ?? (await tokenOfPaid(row));
    if (token) await emailIfReady(id, token);
  }
  return "done";
}

/** Finished paid reports whose "ready" email never went out: sent again by the hourly job. */
export async function emailFinishedChecks(limit = 10): Promise<number> {
  await ensureAnswersTables();
  const rows = await prisma.answerCheck.findMany({
    where: { kind: "full", status: "done", emailedAt: null, email: { not: null }, paidAt: { not: null }, stripeSessionId: { not: null }, completedAt: { gt: new Date(Date.now() - 7 * 86_400_000), lt: new Date(Date.now() - 5 * 60_000) } },
    orderBy: { completedAt: "desc" },
    take: limit,
    select: { id: true, stripeSessionId: true },
  });
  for (const r of rows) {
    const token = await tokenOfPaid(r);
    if (token) await emailIfReady(r.id, token);
  }
  return rows.length;
}
