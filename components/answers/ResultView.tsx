"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, ExternalLink, Info, Loader2, XCircle } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { plainText } from "@/lib/answers/text";
import { tipsFor } from "@/lib/answers/tips";
import { RUNNING, type AnswerResult, type AssistantId, type CheckView, type SourceKind } from "@/lib/answers/types";
import FullReportOffer from "./FullReportOffer";

// One check's results: the visibility figure, one card per assistant (per
// question on a full report), who is named most, why, and what to do. While
// the check runs it polls GET /api/tools/ai-answers/<token>. Assistant text
// is shown as plain text only; links are http(s) and nofollow.

const ASSISTANT: Record<AssistantId, string> = { chatgpt: "ChatGPT", claude: "Claude" };
const POLL_MS = 4000;

export default function ResultView({
  initial,
  token,
  price,
  paidReturn = false,
  canceled = false,
}: {
  initial: CheckView;
  /** Absent in the admin view: no polling, no offer. */
  token?: string;
  price?: string;
  paidReturn?: boolean;
  canceled?: boolean;
}) {
  const t = useT();
  const [view, setView] = useState(initial);
  const running = RUNNING.includes(view.status) && view.error !== "budget";
  const waitingForPayment = view.status === "draft" && paidReturn;

  useEffect(() => {
    if (!token || !(running || waitingForPayment)) return;
    let live = true;
    let tries = 0;
    const tick = async () => {
      tries++;
      try {
        const res = await fetch(`/api/tools/ai-answers/${token}`, { cache: "no-store" });
        if (res.ok && live) setView((await res.json()) as CheckView);
      } catch {
        // try again on the next tick
      }
    };
    const id = window.setInterval(() => {
      // About 25 minutes at most, then the visitor can reload.
      if (tries > 375) return window.clearInterval(id);
      void tick();
    }, POLL_MS);
    return () => {
      live = false;
      window.clearInterval(id);
    };
  }, [token, running, waitingForPayment]);

  const full = view.kind === "full";

  return (
    <div className="space-y-8" data-testid="answers-result" data-status={view.status}>
      <header>
        <p className="font-dm text-sm text-[#5A6E84]">
          {full ? t("tools.answers.r.fullLabel", { n: view.questions.length }) : t("tools.answers.r.freeLabel")}
        </p>
        <h1 className="mt-1 break-words font-syne text-2xl font-extrabold text-[#0D1B2A] sm:text-4xl">{t("tools.answers.r.title", { business: view.business })}</h1>
        <p className="mt-2 break-words font-dm text-sm text-[#3A4A5C]">
          {view.category} · {view.location}
          {view.website ? ` · ${view.website}` : ""}
        </p>
      </header>

      {canceled && <Box tone="muted">{t("tools.answers.r.canceled")}</Box>}

      {view.status === "draft" &&
        (paidReturn ? (
          <Box tone="info" icon={<Loader2 size={18} className="animate-spin" aria-hidden />}>{t("tools.answers.r.confirming")}</Box>
        ) : (
          <Box tone="muted">{t("tools.answers.r.unpaid")}</Box>
        ))}

      {view.error === "budget" && (
        <Box tone="warn" icon={<AlertTriangle size={18} aria-hidden />}>
          {full ? t("tools.answers.r.budgetPaid") : t("tools.answers.err.budget")}
        </Box>
      )}

      {running && <Progress view={view} />}

      {view.status === "failed" && view.error !== "budget" && (
        <Box tone="warn" icon={<AlertTriangle size={18} aria-hidden />}>
          {full ? t("tools.answers.r.failedPaid") : t("tools.answers.r.failed")}{" "}
          {!full && (
            <Link href="/tools/ai-answers" className="font-semibold text-[#2251A3] underline-offset-2 hover:underline">
              {t("tools.answers.r.tryAgain")}
            </Link>
          )}
        </Box>
      )}

      {view.status === "done" && <Results view={view} />}

      {view.status === "done" && !full && token && price && (
        <FullReportOffer token={token} price={price} firstQuestion={view.questions[0] ?? ""} category={view.category} location={view.location} />
      )}
    </div>
  );
}

function Box({ tone, icon, children }: { tone: "info" | "warn" | "muted"; icon?: React.ReactNode; children: React.ReactNode }) {
  const cls =
    tone === "warn"
      ? "border-amber-200 bg-amber-50 text-[#6B4A0A]"
      : tone === "info"
        ? "border-[#BFD0EA] bg-[#EBF0FA] text-[#1B3A6B]"
        : "border-[#D2DCE8] bg-white text-[#3A4A5C]";
  return (
    <div role="status" className={`flex items-start gap-3 rounded-2xl border p-5 font-dm text-sm leading-relaxed ${cls}`}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Progress({ view }: { view: CheckView }) {
  const t = useT();
  const pct = Math.min(100, Math.round((view.progress.done / view.progress.total) * 100));
  const names = view.assistants.map((a) => ASSISTANT[a]).join(t("tools.answers.and"));
  return (
    <section className="rounded-2xl border border-[#D2DCE8] bg-white p-6" aria-live="polite" data-testid="answers-progress">
      <div className="flex items-center gap-3">
        <Loader2 size={20} className="shrink-0 animate-spin text-[#2251A3]" aria-hidden />
        <p className="font-dm text-sm font-semibold text-[#0D1B2A]">{t("tools.answers.r.running", { names })}</p>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#E3E9F2]">
        <div className="h-full rounded-full bg-[#F47C20] transition-all duration-500" style={{ width: `${Math.max(4, pct)}%` }} />
      </div>
      <p className="mt-2 font-dm text-xs text-[#5A6E84]">
        {t("tools.answers.r.progress", { done: view.progress.done, total: view.progress.total })} ·{" "}
        {view.kind === "full" ? t("tools.answers.r.waitFull") : t("tools.answers.r.waitFree")}
      </p>
    </section>
  );
}

function Results({ view }: { view: CheckView }) {
  const t = useT();
  const full = view.kind === "full";
  const tips = tipsFor({ visibility: view.visibility, competitors: view.competitors, domains: view.domains, website: view.website });
  const chatgptFailed = view.answers.some((a) => a.assistant === "chatgpt" && !a.ok);
  const { named, checked } = view.visibility;

  return (
    <>
      <section className="rounded-2xl bg-[#0D1B2A] p-6 text-white sm:p-8" data-testid="answers-visibility">
        <p className="font-dm text-xs font-semibold uppercase tracking-wider text-white/60">{t("tools.answers.r.visibility")}</p>
        <p className="mt-2 font-syne text-5xl font-extrabold text-[#F47C20]">
          {named}
          <span className="text-white/50"> / {checked}</span>
        </p>
        <p className="mt-2 font-dm text-sm text-white/80">{t("tools.answers.r.visibilityBody", { named, checked })}</p>
        {view.reused && <p className="mt-3 font-dm text-xs text-white/60">{t("tools.answers.r.reused")}</p>}
      </section>

      {chatgptFailed && (
        <Box tone="muted" icon={<Info size={18} aria-hidden />}>
          {t("tools.answers.r.chatgptFailed")}
        </Box>
      )}

      {full && view.competitors.length > 0 && <ShareOfVoice view={view} />}

      {view.questions.map((q, i) => {
        const answers = view.answers.filter((a) => a.q === i);
        if (!answers.length) return null;
        return (
          <section key={i} aria-labelledby={`q-${i}`}>
            <h2 id={`q-${i}`} className="font-syne text-lg font-bold text-[#0D1B2A] sm:text-xl">
              {full && <span className="mr-2 text-[#F47C20]">{i + 1}.</span>}
              <span className="break-words">“{q}”</span>
            </h2>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {answers.map((a) => (
                <AnswerCard key={a.assistant} a={a} />
              ))}
            </div>
          </section>
        );
      })}

      <Why view={view} />

      <section className="rounded-2xl border border-[#D2DCE8] bg-white p-6 sm:p-7" aria-labelledby="todo">
        <h2 id="todo" className="font-syne text-xl font-bold text-[#0D1B2A]">{t("tools.answers.r.todo")}</h2>
        {full && view.planIntro && <p className="mt-3 font-dm text-sm leading-relaxed text-[#3A4A5C]">{view.planIntro}</p>}
        {full && view.plan && view.plan.length > 0 && (
          <ol className="mt-4 space-y-4" data-testid="answers-plan">
            {view.plan.map((p, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F47C20] font-dm text-sm font-bold text-white">{i + 1}</span>
                <div className="min-w-0">
                  <h3 className="font-dm text-[15px] font-semibold text-[#0D1B2A]">{p.title}</h3>
                  <p className="mt-1 font-dm text-sm leading-relaxed text-[#3A4A5C]">{p.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
        {full && view.plan && <h3 className="mt-6 font-dm text-sm font-semibold uppercase tracking-wider text-[#5A6E84]">{t("tools.answers.r.alsoDo")}</h3>}
        <ul className="mt-4 space-y-4" data-testid="answers-tips">
          {tips.map((tip) => (
            <li key={tip.id} className="flex gap-3">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#1E9E6A]" aria-hidden />
              <div className="min-w-0">
                <p className="font-dm text-[15px] font-semibold text-[#0D1B2A]">{t(`tools.answers.tip.${tip.id}.t`, tip.vars)}</p>
                <p className="mt-0.5 font-dm text-sm leading-relaxed text-[#3A4A5C]">{t(`tools.answers.tip.${tip.id}.b`, tip.vars)}</p>
                {tip.href && tip.cta && (
                  <Link href={tip.href} className="mt-1 inline-flex items-center gap-1 font-dm text-sm font-semibold text-[#2251A3] hover:underline">
                    {t(`tools.answers.tip.${tip.id}.cta`)} <ArrowRight size={14} aria-hidden />
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="rounded-2xl border border-[#D2DCE8] bg-[#F8FAFD] p-5 font-dm text-xs leading-relaxed text-[#5A6E84]" data-testid="answers-honest">
        {t("tools.answers.r.honest")}
      </p>
    </>
  );
}

function AnswerCard({ a }: { a: AnswerResult }) {
  const t = useT();
  const text = plainText(a.text);
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-[#D2DCE8] bg-white p-5" data-testid={`answer-${a.assistant}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-syne text-lg font-bold text-[#0D1B2A]">{ASSISTANT[a.assistant]}</h3>
        {!a.ok ? (
          <span className="rounded-full bg-[#EEF1F5] px-3 py-1 font-dm text-xs font-semibold text-[#5A6E84]">{t("tools.answers.r.notChecked")}</span>
        ) : a.mentioned ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F6EF] px-3 py-1 font-dm text-xs font-bold text-[#14603F]" data-testid="badge-named">
            <CheckCircle2 size={13} aria-hidden />
            {a.position ? t("tools.answers.r.namedAt", { n: a.position }) : t("tools.answers.r.named")}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FDECEC] px-3 py-1 font-dm text-xs font-bold text-[#8A1F1F]" data-testid="badge-not-named">
            <XCircle size={13} aria-hidden />
            {t("tools.answers.r.notNamed")}
          </span>
        )}
      </div>

      {!a.ok ? (
        <p className="mt-3 font-dm text-sm text-[#5A6E84]">{a.error === "budget" ? t("tools.answers.err.budget") : t("tools.answers.r.assistantFailed", { name: ASSISTANT[a.assistant] })}</p>
      ) : (
        <>
          {a.named.length > 0 && (
            <div className="mt-3">
              <p className="font-dm text-xs font-semibold uppercase tracking-wider text-[#5A6E84]">{t("tools.answers.r.recommended")}</p>
              <ol className="mt-2 flex flex-wrap gap-1.5">
                {a.named.map((n, i) => (
                  <li
                    key={`${n.name}-${i}`}
                    className={`max-w-full break-words rounded-lg px-2.5 py-1 font-dm text-xs ${n.isYou ? "bg-[#F47C20] font-bold text-white" : "bg-[#EEF3FA] text-[#1B3A6B]"}`}
                  >
                    {a.named.length > 1 ? `${i + 1}. ` : ""}
                    {n.name}
                  </li>
                ))}
              </ol>
            </div>
          )}
          <details className="group mt-4">
            <summary className="cursor-pointer list-none font-dm text-sm font-semibold text-[#2251A3] [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">{t("tools.answers.r.showAnswer")}</span>
              <span className="hidden group-open:inline">{t("tools.answers.r.hideAnswer")}</span>
            </summary>
            <p className="mt-3 max-h-[28rem] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-[#F8FAFD] p-4 font-dm text-sm leading-relaxed text-[#3A4A5C]">{text}</p>
          </details>
          {a.sources.length > 0 && (
            <div className="mt-4">
              <p className="font-dm text-xs font-semibold uppercase tracking-wider text-[#5A6E84]">{t("tools.answers.r.sources")}</p>
              <ul className="mt-2 space-y-1.5">
                {a.sources.slice(0, 8).map((s) => (
                  <li key={s.url} className="min-w-0">
                    <a href={s.url} target="_blank" rel="nofollow noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 font-dm text-sm text-[#2251A3] hover:underline">
                      <ExternalLink size={13} className="shrink-0" aria-hidden />
                      <span className="min-w-0 truncate">{s.title || s.domain}</span>
                      <span className="shrink-0 text-xs text-[#7A8FA6]">{s.domain}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </article>
  );
}

function ShareOfVoice({ view }: { view: CheckView }) {
  const t = useT();
  const total = view.visibility.checked;
  const rows = [{ name: view.business, count: view.visibility.named, you: true }, ...view.competitors.slice(0, 10).map((c) => ({ name: c.name, count: c.count, you: false }))].sort(
    (a, b) => b.count - a.count || Number(b.you) - Number(a.you),
  );
  return (
    <section className="rounded-2xl border border-[#D2DCE8] bg-white p-6 sm:p-7" aria-labelledby="sov" data-testid="answers-sov">
      <h2 id="sov" className="font-syne text-xl font-bold text-[#0D1B2A]">{t("tools.answers.r.sov")}</h2>
      <p className="mt-1 font-dm text-sm text-[#5A6E84]">{t("tools.answers.r.sovBody", { total })}</p>
      <table className="mt-4 w-full table-fixed font-dm text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-[#5A6E84]">
            <th className="pb-2 font-semibold">{t("tools.answers.r.sovName")}</th>
            <th className="w-24 pb-2 text-right font-semibold sm:w-40">{t("tools.answers.r.sovCount")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.name}-${i}`} className="border-t border-[#E8EFF8]">
              <td className={`break-words py-2 pr-3 ${r.you ? "font-bold text-[#B8500A]" : "text-[#0D1B2A]"}`}>
                {r.name}
                {r.you && <span className="ml-1 font-normal text-[#7A8FA6]">({t("tools.answers.r.you")})</span>}
              </td>
              <td className="py-2 text-right">
                <div className="flex items-center justify-end gap-2">
                  <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-[#E3E9F2] sm:block">
                    <div className={`h-full rounded-full ${r.you ? "bg-[#F47C20]" : "bg-[#2251A3]"}`} style={{ width: `${total ? Math.round((r.count / total) * 100) : 0}%` }} />
                  </div>
                  <span className="tabular-nums text-[#0D1B2A]">
                    {r.count}/{total}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const KIND_ORDER: SourceKind[] = ["reviews", "maps", "directory", "you", "social", "other"];

function Why({ view }: { view: CheckView }) {
  const t = useT();
  if (!view.domains.length) {
    return (
      <section className="rounded-2xl border border-[#D2DCE8] bg-white p-6 sm:p-7" aria-labelledby="why">
        <h2 id="why" className="font-syne text-xl font-bold text-[#0D1B2A]">{t("tools.answers.r.why")}</h2>
        <p className="mt-2 font-dm text-sm text-[#3A4A5C]">{t("tools.answers.r.whyNone")}</p>
      </section>
    );
  }
  const groups = KIND_ORDER.map((k) => ({ kind: k, items: view.domains.filter((d) => d.kind === k) })).filter((g) => g.items.length);
  return (
    <section className="rounded-2xl border border-[#D2DCE8] bg-white p-6 sm:p-7" aria-labelledby="why" data-testid="answers-why">
      <h2 id="why" className="font-syne text-xl font-bold text-[#0D1B2A]">{t("tools.answers.r.why")}</h2>
      <p className="mt-1 font-dm text-sm text-[#5A6E84]">{t("tools.answers.r.whyBody")}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {groups.map((g) => (
          <div key={g.kind} className="min-w-0 rounded-xl bg-[#F8FAFD] p-4">
            <h3 className="font-dm text-sm font-semibold text-[#0D1B2A]">{t(`tools.answers.kind.${g.kind}`)}</h3>
            <ul className="mt-2 space-y-1">
              {g.items.map((d) => (
                <li key={d.domain} className="flex justify-between gap-3 font-dm text-sm text-[#3A4A5C]">
                  <span className="min-w-0 truncate">{d.domain}</span>
                  <span className="shrink-0 tabular-nums text-xs text-[#7A8FA6]">{t("tools.answers.r.inAnswers", { n: d.count })}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
