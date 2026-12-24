import { onlyCounters } from "@/lib/cache/public-data";
import { onTableWrite } from "@/lib/db/write-events";

// Pre-translation runs when there is something new to translate, not on a
// schedule: saving an article, a track, a lesson, a quiz, a lab... starts the
// translate job (app/api/cron/translate) ten minutes later (one run for a
// burst of edits). The job sends what is missing as a half-price batch, so it
// is run again every 30 minutes until it answers "complete", then it stops.
// Visitors never wait on this: a page in French that is not translated yet
// translates itself on the first visit (lib/i18n/content.ts).
// Started once per server (instrumentation.ts).

const CONTENT_TABLES = new Set(["BlogPost", "LearnTrack", "LearnModule", "Lesson", "Quiz", "QuizQuestion", "Lab", "Capstone", "FinalExam", "MicroCheck"]);
// TRANSLATE_DEMAND_DELAY_MS: a shorter wait, for tests only.
const FIRST_DELAY_MS = Number(process.env.TRANSLATE_DEMAND_DELAY_MS) || 10 * 60_000;
const FOLLOW_UP_MS = 30 * 60_000;
const MAX_FOLLOW_UPS = 12;

const g = globalThis as unknown as { __tibTranslateOnDemand?: { timer: ReturnType<typeof setTimeout> | null; running: boolean; again: boolean } };

async function runOnce(followUps: number): Promise<void> {
  const st = g.__tibTranslateOnDemand!;
  if (st.running) {
    st.again = true;
    return;
  }
  st.running = true;
  let complete = true;
  try {
    const { runJobNow } = await import("@/lib/cron/in-process");
    const line = await runJobNow("translate");
    // "translate 200 12s {...}": the job's JSON says whether anything is left.
    const json = line.slice(line.indexOf("{"));
    complete = /"complete":true/.test(json) || /needs CRON_SECRET|ANTHROPIC_API_KEY is not set/.test(line);
    console.log(`[translate-on-demand] ${line.slice(0, 160)}${complete ? " (done)" : ""}`);
  } catch (err) {
    console.error("[translate-on-demand]", err);
  } finally {
    st.running = false;
  }
  if (st.again) {
    st.again = false;
    schedule(FIRST_DELAY_MS, 0);
  } else if (!complete && followUps < MAX_FOLLOW_UPS) {
    schedule(FOLLOW_UP_MS, followUps + 1);
  }
}

function schedule(ms: number, followUps: number) {
  const st = g.__tibTranslateOnDemand!;
  if (st.timer) clearTimeout(st.timer);
  st.timer = setTimeout(() => {
    st.timer = null;
    void runOnce(followUps);
  }, ms);
  st.timer.unref?.();
}

/** Asks for a pre-translation run soon (several asks in a row make one run). */
export function requestTranslation(): void {
  if (!g.__tibTranslateOnDemand) return;
  schedule(FIRST_DELAY_MS, 0);
}

export function startTranslateOnDemand(): void {
  if (g.__tibTranslateOnDemand) return;
  g.__tibTranslateOnDemand = { timer: null, running: false, again: false };
  onTableWrite((table, sql) => {
    if (!CONTENT_TABLES.has(table) || !/^\s*(INSERT|UPDATE)/i.test(sql) || onlyCounters(table, sql)) return;
    requestTranslation();
  });
}
