"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { FREE_SUGGESTIONS, QUESTION_MAX } from "@/lib/answers/schema";

// The free check: the business, then one customer question (a suggestion or
// the visitor's own). The check runs on the server and the results live at
// /tools/ai-answers/r/<token>.

const input =
  "w-full rounded-xl border border-[#D2DCE8] bg-white px-4 py-3 font-dm text-sm text-[#0D1B2A] outline-none transition-all placeholder:text-[#7A8FA6] focus:border-[#2251A3] focus:ring-2 focus:ring-[#2251A3]/20 disabled:opacity-60";
const label = "mb-1.5 block font-dm text-sm font-semibold text-[#0D1B2A]";

export default function CheckForm() {
  const t = useT();
  const router = useRouter();
  const [business, setBusiness] = useState("");
  const [website, setWebsite] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("");
  const [picked, setPicked] = useState<number>(FREE_SUGGESTIONS[0]);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fill = (n: number) => t(`tools.answers.q.${n}`, { category: category.trim() || "…", location: location.trim() || "…" });
  const question = picked > 0 ? fill(picked) : custom;
  const ready = business.trim().length >= 2 && location.trim().length >= 2 && category.trim().length >= 2 && question.trim().length >= 8;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tools/ai-answers/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ business, website: website.trim() || undefined, location, category, question: question.slice(0, QUESTION_MAX) }),
      });
      const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !data.token) throw new Error(data.error || t("tools.answers.err.generic"));
      router.push(`/tools/ai-answers/r/${data.token}`);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("tools.answers.err.generic"));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-3xl rounded-2xl border border-[#D2DCE8] bg-white p-5 shadow-sm sm:p-7" data-testid="answers-form">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="ans-business" className={label}>{t("tools.answers.form.business")}</label>
          <input id="ans-business" className={input} value={business} onChange={(e) => setBusiness(e.target.value)} maxLength={120} required disabled={busy} placeholder={t("tools.answers.form.businessPh")} autoComplete="organization" data-testid="ans-business" />
        </div>
        <div>
          <label htmlFor="ans-website" className={label}>
            {t("tools.answers.form.website")} <span className="font-normal text-[#7A8FA6]">{t("tools.answers.form.optional")}</span>
          </label>
          <input id="ans-website" className={input} value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={200} disabled={busy} inputMode="url" placeholder="example.com" autoComplete="url" data-testid="ans-website" />
        </div>
        <div>
          <label htmlFor="ans-location" className={label}>{t("tools.answers.form.location")}</label>
          <input id="ans-location" className={input} value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} required disabled={busy} placeholder={t("tools.answers.form.locationPh")} data-testid="ans-location" />
        </div>
        <div>
          <label htmlFor="ans-category" className={label}>{t("tools.answers.form.category")}</label>
          <input id="ans-category" className={input} value={category} onChange={(e) => setCategory(e.target.value)} maxLength={80} required disabled={busy} placeholder={t("tools.answers.form.categoryPh")} data-testid="ans-category" />
        </div>
      </div>

      <fieldset className="mt-6" disabled={busy}>
        <legend className={label}>{t("tools.answers.form.question")}</legend>
        <p className="mb-3 font-dm text-xs text-[#5A6E84]">{t("tools.answers.form.questionHelp")}</p>
        <div className="space-y-2">
          {FREE_SUGGESTIONS.map((n) => (
            <label
              key={n}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 font-dm text-sm transition-colors ${picked === n ? "border-[#2251A3] bg-[#EBF0FA] text-[#0D1B2A]" : "border-[#D2DCE8] text-[#3A4A5C] hover:border-[#9FB3CC]"}`}
            >
              <input type="radio" name="ans-q" className="mt-0.5 accent-[#2251A3]" checked={picked === n} onChange={() => setPicked(n)} data-testid={`ans-q-${n}`} />
              <span className="min-w-0 break-words">{fill(n)}</span>
            </label>
          ))}
          <label className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 font-dm text-sm transition-colors ${picked === 0 ? "border-[#2251A3] bg-[#EBF0FA]" : "border-[#D2DCE8] hover:border-[#9FB3CC]"}`}>
            <input
              type="radio"
              name="ans-q"
              className="mt-0.5 accent-[#2251A3]"
              checked={picked === 0}
              onChange={() => {
                if (!custom) setCustom(fill(picked || FREE_SUGGESTIONS[0]));
                setPicked(0);
              }}
              data-testid="ans-q-own"
            />
            <span className="min-w-0 flex-1">
              <span className="text-[#0D1B2A]">{t("tools.answers.form.own")}</span>
              {picked === 0 && (
                <>
                  <textarea
                    className={`${input} mt-2 min-h-[72px] resize-y`}
                    value={custom}
                    onChange={(e) => setCustom(e.target.value.slice(0, QUESTION_MAX))}
                    maxLength={QUESTION_MAX}
                    aria-label={t("tools.answers.form.own")}
                    data-testid="ans-q-text"
                  />
                  <span className="mt-1 block text-right font-dm text-xs text-[#7A8FA6]">{custom.length}/{QUESTION_MAX}</span>
                </>
              )}
            </span>
          </label>
        </div>
      </fieldset>

      <button type="submit" disabled={!ready || busy} className="btn-primary mt-6 w-full justify-center rounded-xl px-6 py-3 disabled:cursor-not-allowed disabled:opacity-50" data-testid="ans-submit" data-track="cta-ai-answers-check">
        {busy ? (
          <>
            <Loader2 size={16} className="animate-spin" aria-hidden /> {t("tools.answers.form.checking")}
          </>
        ) : (
          <>
            <Search size={16} aria-hidden /> {t("tools.answers.form.submit")}
          </>
        )}
      </button>
      <p className="mt-3 text-center font-dm text-xs text-[#5A6E84]">{t("tools.answers.form.note")}</p>
      {error && (
        <div role="alert" data-testid="ans-error" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center font-dm text-sm text-[#7A2020]">
          {error}
        </div>
      )}
    </form>
  );
}
