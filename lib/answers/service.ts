import { randomUUID } from "crypto";
import type { AnswerCheck } from "@prisma/client";
import prisma from "@/lib/prisma";
import { ensureAnswersTables } from "./db";
import { freeDailyCap, MAX_ATTEMPTS, REUSE_HOURS, STALE_MINUTES } from "./config";
import { hashIp, hashToken, looksLikeToken, newToken } from "./token";
import { hostOf, normalize } from "./match";
import { competitorsOf, domainsOf, visibilityOf } from "./summary";
import type { CheckInputT } from "./schema";
import type { AnswerResult, AssistantId, CheckStatus, CheckView, Competitor, StoredResults, StoredSummary } from "./types";

export async function findCheckByToken(token: unknown): Promise<AnswerCheck | null> {
  if (!looksLikeToken(token)) return null;
  await ensureAnswersTables();
  const row = await prisma.answerCheck.findUnique({ where: { tokenHash: hashToken(token) } });
  // A refunded or disputed report closes its private link (lib/payments/refunds.ts).
  return row && row.status !== "refunded" ? row : null;
}

const STATUSES: readonly CheckStatus[] = ["draft", "paid", "queued", "running", "done", "failed"];

/** What the results page shows: never the email, address hash, ids or payment details. */
export function viewOf(row: AnswerCheck): CheckView {
  const questions = Array.isArray(row.questions) ? (row.questions as unknown[]).filter((q): q is string => typeof q === "string") : [];
  const results = (row.results ?? null) as StoredResults | null;
  const answers: AnswerResult[] = Array.isArray(results?.answers) ? results!.answers : [];
  const assistants: AssistantId[] = Array.isArray(results?.assistants) && results!.assistants.length ? results!.assistants : ["claude"];
  const summary = (row.summary ?? {}) as unknown as StoredSummary;
  const competitors = Array.isArray(row.competitors) ? (row.competitors as unknown as Competitor[]) : competitorsOf(answers);
  const status = (STATUSES as readonly string[]).includes(row.status) ? (row.status as CheckStatus) : "failed";
  return {
    kind: row.kind === "full" ? "full" : "free",
    status,
    business: row.business,
    website: row.website,
    location: row.location,
    category: row.category,
    questions,
    assistants,
    answers,
    visibility: visibilityOf(answers),
    competitors,
    domains: Array.isArray(summary.domains) ? summary.domains : domainsOf(answers, hostOf(row.website)),
    plan: Array.isArray(summary.plan) ? summary.plan : null,
    planIntro: typeof summary.planIntro === "string" ? summary.planIntro : null,
    progress: { done: answers.length, total: Math.max(1, questions.length * assistants.length) },
    error: row.error === "budget" ? "budget" : status === "failed" ? "failed" : null,
    reused: !!summary.reused,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
  };
}

/** True when a run should be (re)started from the results page: never started, stuck, or a paid one to retry. */
export function needsRun(row: AnswerCheck, now = Date.now()): boolean {
  if (row.attempts >= MAX_ATTEMPTS) return false;
  const ago = (d: Date | null | undefined) => (d ? now - d.getTime() : Infinity);
  switch (row.status) {
    case "running":
      return ago(row.startedAt) > STALE_MINUTES * 60_000;
    case "queued":
      return ago(row.createdAt) > 60_000;
    case "paid":
      // Paused for the AI budget: look again every few minutes, not on every poll.
      return row.error === "budget" ? ago(row.updatedAt) > 5 * 60_000 : ago(row.paidAt ?? row.updatedAt) > 60_000;
    case "failed":
      return row.kind === "full" && row.error !== "budget" && ago(row.updatedAt) > 30_000;
    default:
      return false;
  }
}

export type CreateFreeResult = { ok: true; id: string; token: string; reused: boolean } | { ok: false; code: "cap" };

const same = (a: string, b: string) => normalize(a) === normalize(b);

/**
 * A free check: a recent identical one (same business, place and question
 * within REUSE_HOURS) is shown again under a new private link with no new AI
 * spend; otherwise a new check is queued, within the site's daily cap.
 */
export async function createFreeCheck(input: CheckInputT, opts: { locale: string; ip: string }): Promise<CreateFreeResult> {
  await ensureAnswersTables();
  const since = new Date(Date.now() - REUSE_HOURS * 3_600_000);
  const token = newToken();
  const base = {
    tokenHash: hashToken(token),
    kind: "free",
    locale: opts.locale,
    business: input.business,
    website: input.website,
    location: input.location,
    category: input.category,
    questions: [input.question],
    ipHash: hashIp(opts.ip),
  };

  const candidates = await prisma.answerCheck.findMany({
    where: {
      kind: "free",
      status: "done",
      parentId: null,
      createdAt: { gte: since },
      business: { equals: input.business, mode: "insensitive" },
      location: { equals: input.location, mode: "insensitive" },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const hit = candidates.find((c) => {
    const q = Array.isArray(c.questions) ? (c.questions as unknown[])[0] : null;
    return typeof q === "string" && same(q, input.question) && hostOf(c.website) === hostOf(input.website);
  });
  if (hit) {
    const id = randomUUID();
    const summary = { ...((hit.summary ?? {}) as unknown as StoredSummary), reused: true };
    await prisma.answerCheck.create({
      data: {
        ...base,
        id,
        status: "done",
        parentId: hit.id,
        results: hit.results ?? undefined,
        competitors: hit.competitors ?? undefined,
        summary: JSON.parse(JSON.stringify(summary)),
        completedAt: hit.completedAt,
      },
    });
    return { ok: true, id, token, reused: true };
  }

  const fresh = await prisma.answerCheck.count({ where: { kind: "free", parentId: null, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
  if (fresh >= freeDailyCap()) return { ok: false, code: "cap" };
  // The count above is a quick read; this atomic counter is the real ceiling
  // (simultaneous requests cannot slip past it).
  const { checkRateLimit } = await import("@/lib/rate-limit");
  if (!(await checkRateLimit("answers-free:global", freeDailyCap(), 86_400_000))) return { ok: false, code: "cap" };

  const id = randomUUID();
  await prisma.answerCheck.create({ data: { ...base, id, status: "queued" } });
  return { ok: true, id, token, reused: false };
}

/** Paid full reports that stalled (restart, outage, budget pause): for the hourly safety net. */
export async function pendingPaidChecks(limit = 3): Promise<string[]> {
  await ensureAnswersTables();
  const rows = await prisma.answerCheck.findMany({
    where: { kind: "full", paidAt: { not: null }, attempts: { lt: MAX_ATTEMPTS }, status: { in: ["queued", "paid", "running", "failed"] } },
    orderBy: { paidAt: "asc" },
    take: 25,
  });
  return rows.filter((r) => needsRun(r)).slice(0, limit).map((r) => r.id);
}
