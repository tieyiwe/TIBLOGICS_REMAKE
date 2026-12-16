"use client";

import { useMemo, useState } from "react";
import { Check, Loader2, Plus, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { MAX_QUESTIONS_CLIENT, QUESTION_MAX, TEMPLATE_COUNT } from "@/lib/answers/schema";

// The full report offer under a finished free check: up to 10 customer
// questions (prefilled, editable) and an email, then Stripe Checkout.

export default function FullReportOffer({ token, price, firstQuestion, category, location }: { token: string; price: string; firstQuestion: string; category: string; location: string }) {
  const t = useT();
  const prefilled = useMemo(() => {
    const out = [firstQuestion];
    for (let n = 1; n <= TEMPLATE_COUNT && out.length < MAX_QUESTIONS_CLIENT; n++) {
      const q = t(`tools.answers.q.${n}`, { category, location });
      if (!out.some((x) => x.toLowerCase() === q.toLowerCase())) out.push(q);
    }
    return out.filter(Boolean).map((q) => q.slice(0, QUESTION_MAX));
  }, [t, firstQuestion, category, location]);
  const [questions, setQuestions] = useState<string[]>(prefilled);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clean = questions.map((q) => q.trim()).filter((q) => q.length >= 8);
  const valid = clean.length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function buy(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/tools/ai-answers/${token}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), questions: clean }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error || t("tools.answers.err.checkoutFailed"));
      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("tools.answers.err.checkoutFailed"));
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#F47C20] bg-white p-6 shadow-lg shadow-[#F47C20]/10 sm:p-8" aria-labelledby="full-offer" data-testid="answers-offer">
      <h2 id="full-offer" className="font-syne text-2xl font-bold text-[#0D1B2A]">{t("tools.answers.offer.title")}</h2>
      <p className="mt-2 font-dm text-sm leading-relaxed text-[#3A4A5C]">{t("tools.answers.offer.body", { price })}</p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {[1, 2, 3, 4].map((n) => (
          <li key={n} className="flex gap-2 font-dm text-sm text-[#3A4A5C]">
            <Check size={16} className="mt-0.5 shrink-0 text-[#1E9E6A]" aria-hidden /> {t(`tools.answers.offer.item${n}`)}
          </li>
        ))}
      </ul>

      <form onSubmit={buy} className="mt-6">
        <fieldset disabled={busy}>
          <legend className="font-dm text-sm font-semibold text-[#0D1B2A]">{t("tools.answers.offer.questions", { n: MAX_QUESTIONS_CLIENT })}</legend>
          <ol className="mt-3 space-y-2">
            {questions.map((q, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-2.5 w-5 shrink-0 text-right font-dm text-xs font-semibold text-[#7A8FA6]">{i + 1}.</span>
                <input
                  value={q}
                  onChange={(e) => setQuestions((qs) => qs.map((x, j) => (j === i ? e.target.value.slice(0, QUESTION_MAX) : x)))}
                  maxLength={QUESTION_MAX}
                  aria-label={t("tools.answers.offer.questionN", { n: i + 1 })}
                  className="min-w-0 flex-1 rounded-lg border border-[#D2DCE8] bg-white px-3 py-2 font-dm text-sm text-[#0D1B2A] outline-none focus:border-[#2251A3] focus:ring-2 focus:ring-[#2251A3]/20"
                />
                <button
                  type="button"
                  onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
                  disabled={questions.length <= 1}
                  aria-label={t("tools.answers.offer.remove", { n: i + 1 })}
                  className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#7A8FA6] hover:bg-[#F4F7FB] hover:text-[#8A1F1F] disabled:opacity-30"
                >
                  <X size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ol>
          {questions.length < MAX_QUESTIONS_CLIENT && (
            <button type="button" onClick={() => setQuestions((qs) => [...qs, ""])} className="mt-2 inline-flex items-center gap-1 font-dm text-sm font-semibold text-[#2251A3] hover:underline">
              <Plus size={15} aria-hidden /> {t("tools.answers.offer.add")}
            </button>
          )}

          <label htmlFor="ans-email" className="mt-6 block font-dm text-sm font-semibold text-[#0D1B2A]">{t("tools.answers.offer.email")}</label>
          <input
            id="ans-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            required
            autoComplete="email"
            className="mt-1.5 w-full rounded-xl border border-[#D2DCE8] bg-white px-4 py-3 font-dm text-sm text-[#0D1B2A] outline-none focus:border-[#2251A3] focus:ring-2 focus:ring-[#2251A3]/20"
            data-testid="ans-email"
          />
          <p className="mt-1.5 font-dm text-xs text-[#5A6E84]">{t("tools.answers.offer.emailHelp")}</p>

          <button type="submit" disabled={!valid || busy} className="btn-primary mt-5 w-full justify-center rounded-xl px-6 py-3 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto" data-testid="ans-buy" data-track="cta-ai-answers-buy">
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
            {t("tools.answers.offer.buy", { price })}
          </button>
        </fieldset>
        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-dm text-sm text-[#7A2020]">
            {error}
          </div>
        )}
      </form>
    </section>
  );
}
