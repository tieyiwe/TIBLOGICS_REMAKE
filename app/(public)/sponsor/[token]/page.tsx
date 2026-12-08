import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getT } from "@/lib/i18n/server";
import { isLocale } from "@/lib/i18n/config";
import { sponsorReport } from "@/lib/learn/scholarship/admin";
import { sponsorFromToken } from "@/lib/learn/scholarship/sponsor-dashboard";
import ScholarSeal from "@/components/learn/scholarship/ScholarSeal";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("learn.sponsor.dash.meta"), robots: { index: false, follow: false } };
}

// A sponsor's private dashboard (link from Admin > Scholarships > Sponsors,
// and in their impact reports): the scholars they fund, by first name and
// initial, with live progress. Read only; the signed link is the key.
export default async function SponsorDashboardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const key = await sponsorFromToken(token);
  if (!key) notFound();
  const [r, t, locale] = await Promise.all([sponsorReport(key), getT(), getLocale()]);
  if (!r.awarded) notFound();
  const lang = isLocale(locale) ? locale : "en";
  const date = (d: Date) => new Intl.DateTimeFormat(lang, { dateStyle: "long" }).format(d);
  const usd = (c: number) => new Intl.NumberFormat(lang, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(c / 100);
  const pct = r.lessonsTotal ? Math.round((r.lessonsDone / r.lessonsTotal) * 100) : 0;
  const stats: Array<[string, string]> = [
    [t("learn.sponsor.dash.scholars"), String(r.accepted)],
    [t("learn.sponsor.dash.tracks"), String(r.tracksUnlocked)],
    [t("learn.sponsor.dash.progress"), `${pct}%`],
    [t("learn.sponsor.dash.certificates"), String(r.certificates)],
    [t("learn.sponsor.dash.exams"), String(r.examsPassed)],
    [t("learn.sponsor.dash.covered"), usd(r.coveredCents)],
  ];

  return (
    <div className="bg-[var(--s2)] pb-20 pt-28 sm:pt-40" data-testid="sponsor-dashboard">
      <div className="mx-auto max-w-5xl px-4">
        <section className="flex flex-col gap-6 rounded-3xl bg-gradient-to-br from-[#1B2A5E] to-[#27407F] p-6 text-white sm:flex-row sm:items-center sm:p-10">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#F9A738]">{t("learn.sponsor.dash.kicker")}</p>
            <h1 className="mt-2 break-words text-3xl font-black sm:text-4xl" data-testid="sponsor-name">{r.sponsor}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">{t("learn.sponsor.dash.lead")}</p>
            <p className="mt-2 text-xs text-white/60">{t("learn.sponsor.dash.updated", { date: date(new Date()) })}</p>
          </div>
          <div className="hidden sm:block">
            <ScholarSeal size={120} />
          </div>
        </section>

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3" data-testid="sponsor-stats">
          {stats.map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-[var(--border)] bg-white p-4 text-center">
              <p className="text-2xl font-black text-[#1B2A5E]">{v}</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[var(--ink3)]">{k}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-[var(--ink2)]">{t("learn.sponsor.dash.awarded", { n: String(r.awarded), accepted: String(r.accepted) })}</p>

        <section className="mt-8">
          <h2 className="text-xl font-black text-[var(--ink)]">{t("learn.sponsor.dash.list")}</h2>
          {r.scholars.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-[var(--border)] bg-white p-5 text-sm text-[var(--ink2)]">{t("learn.sponsor.dash.none")}</p>
          ) : (
            <ul className="mt-3 space-y-3" data-testid="sponsor-scholars">
              {r.scholars.map((s, i) => (
                <li key={i} className="rounded-2xl border border-[var(--border)] bg-white p-5" data-testid="sponsor-scholar">
                  <p className="font-black text-[var(--ink)]">{s.who}</p>
                  {s.since && <p className="text-xs text-[var(--ink3)]">{t("learn.sponsor.dash.since", { date: date(s.since) })}</p>}
                  {s.tracks.length === 0 ? (
                    <p className="mt-2 text-sm text-[var(--ink3)]">{t("learn.sponsor.dash.choosing")}</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {s.tracks.map((tr, j) => {
                        const p = tr.total ? Math.round((tr.done / tr.total) * 100) : 0;
                        return (
                          <li key={j}>
                            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                              <span className="font-semibold text-[var(--ink)]">
                                {tr.title}
                                {tr.certified && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">✓ {t("learn.sponsor.dash.certified")}</span>}
                              </span>
                              <span className="text-xs text-[var(--ink3)]">{t("learn.sponsor.dash.lessons", { done: String(tr.done), total: String(tr.total) })} · {p}%</span>
                            </div>
                            <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--s3)]" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={tr.title}>
                              <div className="h-full rounded-full bg-gradient-to-r from-[#F47C4C] to-[#F9A738]" style={{ width: `${p}%` }} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="mt-6 text-xs leading-relaxed text-[var(--ink3)]">{t("learn.sponsor.dash.privacy")}</p>
      </div>
    </div>
  );
}
