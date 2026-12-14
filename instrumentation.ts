// Runs once per server start (node_modules/next/dist/docs: instrumentation).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  // In the background: the server starts answering at once.
  const { warmDatabase } = await import("./lib/db/warm");
  void warmDatabase();
  // Separately sold monthly tracks: tables, and the one-time mark that keeps
  // them for learners already on the all-tracks plan. Before any new sale.
  const { ensureTrackSubscriptionTables } = await import("./lib/learn/track-subscriptions");
  void ensureTrackSubscriptionTables().catch((err) => console.error("[startup] track subscriptions", err));
  // Admin-edited AI Agent Readiness prices and rules (lib/agent-ready/settings.ts).
  const { loadAgentSettings } = await import("./lib/agent-ready/settings");
  void loadAgentSettings().catch(() => {});
  // Tell IndexNow engines about the main pages (every language) after a deploy.
  const [{ indexNowAfterDeploy }, { MULTILINGUAL_PATHS, SITE_LANGS, siteLangPath }] = await Promise.all([import("./lib/seo/indexnow"), import("./lib/seo/site-lang")]);
  indexNowAfterDeploy([...MULTILINGUAL_PATHS].flatMap((p) => SITE_LANGS.map((l) => siteLangPath(p, l))));
  // Admin app alerts for new bookings, requests, messages (lib/admin/push).
  const { startPushWatch } = await import("./lib/admin/push/watch");
  void startPushWatch().catch((err) => console.error("[startup] push alerts", err));
  // Pre-translation when content is saved, not on a schedule (lib/i18n/translate-on-demand.ts).
  const { startTranslateOnDemand } = await import("./lib/i18n/translate-on-demand");
  startTranslateOnDemand();
  // Timed exams auto-submitted just after their deadline (lib/learn/exam-timers.ts).
  const { startExamTimers } = await import("./lib/learn/exam-timers");
  void startExamTimers().catch((err) => console.error("[startup] exam timers", err));
  // The scholarship job switches itself on with the first sponsor or gift.
  const { startScholarshipJobSwitch } = await import("./lib/learn/scholarship/job-switch");
  startScholarshipJobSwitch();
  // Scheduled jobs inside this server when CRON_IN_PROCESS=1 (lib/cron/in-process.ts).
  const { loadCronPlan } = await import("./lib/cron/plan-store");
  await loadCronPlan().catch(() => {});
  const { startInProcessCron } = await import("./lib/cron/in-process");
  startInProcessCron();
}
