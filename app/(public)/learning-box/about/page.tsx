import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getT } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo/meta";
import ScholarSeal from "@/components/learn/scholarship/ScholarSeal";
import { DonateInline } from "@/components/donate/Donate";
import { applicationsOpen } from "@/lib/learn/scholarship/applications";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return pageMetadata({
    path: "/learning-box/about",
    locale,
    title: t("arfaAbout.meta.title"),
    absoluteTitle: true,
    description: t("arfaAbout.meta.description"),
    cardKicker: "ARFA · AI Academy",
    keywords: ["ARFA", "AI Readiness For All", "TIBLOGICS AI Academy", "Tilo Vision Scholarship", "AI scholarship", "donate AI education"],
  });
}

// About ARFA: what it is, how it teaches, who it is for, and the Tilo Vision
// Scholarship with its donate box. Linked from the learner menu
// (components/learn/LearnNav.tsx) and the ARFA page (/learning-box).
export default async function AboutArfaPage() {
  const [t, open] = await Promise.all([getT(), applicationsOpen().catch(() => false)]);
  const card = "rounded-2xl border border-[var(--border)] bg-white p-6";
  const menu = [
    ["what", t("arfaAbout.menu.what")],
    ["how", t("arfaAbout.menu.how")],
    ["who", t("arfaAbout.menu.who")],
    ["scholarship", t("arfaAbout.menu.scholarship")],
    ["donate", t("arfaAbout.menu.donate")],
  ] as const;

  return (
    <div className="bg-[var(--s2)] pb-20" data-testid="about-arfa">
      {/* Hero (pt clears the fixed site header) */}
      <section className="bg-[var(--ink)] px-4 pb-12 pt-32 text-white sm:pb-14 sm:pt-44">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#F9A738]">{t("arfaAbout.kicker")}</p>
          <h1 className="mt-3 text-4xl font-black leading-tight sm:text-6xl">
            <span className="text-[#F9A738]">AR</span>FA: {t("arfaAbout.title")}
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-white/85 sm:text-lg">{t("arfaAbout.lead")}</p>
        </div>
      </section>

      {/* The page's own menu: sticks under the site header */}
      <nav
        aria-label={t("arfaAbout.menu.label")}
        className="sticky top-[var(--site-header-h,5.5rem)] z-30 border-b border-[var(--border)] bg-white/95 backdrop-blur"
        data-testid="about-arfa-menu"
      >
        <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
          {menu.map(([id, label]) => (
            <li key={id} className="shrink-0">
              <a
                href={`#${id}`}
                className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold ${
                  id === "donate" ? "bg-[#F47C20] text-white hover:bg-[#E06A0E]" : "text-[var(--ink)] hover:bg-[var(--s2)]"
                }`}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mx-auto max-w-6xl px-4">
        {/* What ARFA is */}
        <section id="what" className="scroll-mt-40 pt-12">
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <h2 className="text-2xl font-black text-[var(--ink)] sm:text-3xl">{t("arfaAbout.what.title")}</h2>
              <p className="mt-4 text-base leading-relaxed text-[var(--ink2)]">{t("arfaAbout.what.p1")}</p>
              <p className="mt-3 text-base leading-relaxed text-[var(--ink2)]">{t("arfaAbout.what.p2")}</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-[#1B2A5E] to-[#27407F] p-6 text-white">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#F9A738]">{t("arfaAbout.mission.title")}</p>
              <p className="mt-3 text-lg font-bold leading-snug">{t("arfaAbout.mission.body")}</p>
            </div>
          </div>
          <h3 className="mt-10 text-xl font-black text-[var(--ink)]">{t("arfaAbout.values.title")}</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className={card}>
                <p className="font-black text-[var(--ink)]">{t(`arfaAbout.values.${n}.title`)}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink2)]">{t(`arfaAbout.values.${n}.body`)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How ARFA teaches: the certificate levels and what every track includes */}
        <section id="how" className="scroll-mt-40 pt-14">
          <h2 className="text-2xl font-black text-[var(--ink)] sm:text-3xl">{t("arfaAbout.how.title")}</h2>
          <p className="mt-2 text-base text-[var(--ink2)]">{t("arfaAbout.how.lead")}</p>
          <ol className="mt-5 grid gap-3 sm:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <li key={n} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-white p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1B2A5E] text-sm font-black text-white">{n}</span>
                <span className="font-bold text-[var(--ink)]">{t(`learn.certLevel.${n}.name`)}</span>
              </li>
            ))}
          </ol>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className={card}>
                <p className="text-xs font-black text-[var(--orange2)]">0{n}</p>
                <p className="mt-1 font-bold text-[var(--ink)]">{t(`learn.box.includes.${n}.title`)}</p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink2)]">{t(`learn.box.includes.${n}.body`)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Who it is for */}
        <section id="who" className="scroll-mt-40 pt-14">
          <h2 className="text-2xl font-black text-[var(--ink)] sm:text-3xl">{t("arfaAbout.who.title")}</h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <li key={n} className="flex gap-3 rounded-2xl border border-[var(--border)] bg-white p-5 text-[var(--ink2)]">
                <span aria-hidden="true" className="font-black text-[var(--orange2)]">✓</span>
                {t(`arfaAbout.who.${n}`)}
              </li>
            ))}
          </ul>
        </section>

        {/* The Tilo Vision Scholarship */}
        <section id="scholarship" className="mt-14 scroll-mt-40 overflow-hidden rounded-3xl border border-[#F4C9A0] bg-[#FFFBF6]" data-testid="about-arfa-scholarship">
          <div className="grid items-center gap-6 p-6 sm:p-10 lg:grid-cols-[1fr_auto]">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[var(--orange2)]">{t("arfaAbout.scholar.kicker")}</p>
              <h2 className="mt-2 text-3xl font-black text-[var(--ink)] sm:text-4xl">{t("arfaAbout.scholar.title")}</h2>
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-[var(--ink2)]">{t("arfaAbout.scholar.lead")}</p>
            </div>
            <div className="hidden lg:block">
              <ScholarSeal size={150} />
            </div>
          </div>
          <div className="grid gap-4 px-6 sm:px-10 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className={card}>
                <p className="text-2xl font-black text-[var(--orange2)]">{t(`learn.scholarApply.cover.${n}.big`)}</p>
                <p className="mt-1 font-bold text-[var(--ink)]">{t(`learn.scholarApply.cover.${n}.title`)}</p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink2)]">{t(`learn.scholarApply.cover.${n}.body`)}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-6 p-6 sm:p-10 lg:grid-cols-2">
            <div>
              <h3 className="text-lg font-black text-[var(--ink)]">{t("arfaAbout.scholar.whoTitle")}</h3>
              <ul className="mt-3 space-y-2">
                {[1, 2, 3, 4].map((n) => (
                  <li key={n} className="flex gap-2 text-sm leading-relaxed text-[var(--ink2)]">
                    <span aria-hidden="true" className="font-bold text-[var(--orange2)]">✓</span>
                    {t(`learn.scholarApply.who.${n}`)}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-black text-[var(--ink)]">{t("learn.scholarApply.how.title")}</h3>
              <ol className="mt-3 space-y-2.5">
                {[1, 2, 3, 4].map((n) => (
                  <li key={n} className="flex gap-3 text-sm leading-relaxed text-[var(--ink2)]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1B2A5E] text-[11px] font-black text-white">{n}</span>
                    <span>
                      <strong className="text-[var(--ink)]">{t(`learn.scholarApply.how.${n}.title`)}</strong> {t(`learn.scholarApply.how.${n}.body`)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 border-t border-[#F4C9A0] px-6 py-5 sm:px-10">
            {open && (
              <Link
                href="/tilo-vision-scholarship#apply"
                className="inline-flex min-h-12 items-center rounded-full bg-gradient-to-r from-[#F47C4C] to-[#F9A738] px-6 text-sm font-black text-[#131A1B] hover:brightness-105"
                data-testid="about-arfa-apply"
              >
                {t("arfaAbout.scholar.apply")} →
              </Link>
            )}
            <Link href="/tilo-vision-scholarship" className="inline-flex min-h-12 items-center rounded-full border border-[var(--ink)] px-6 text-sm font-bold text-[var(--ink)] hover:bg-white">
              {t("arfaAbout.scholar.more")}
            </Link>
          </div>
        </section>

        {/* Donate to the scholarship */}
        <section
          id="donate"
          className="mt-10 grid scroll-mt-40 gap-6 rounded-3xl bg-gradient-to-br from-[#1B2A5E] to-[#27407F] p-6 text-white sm:p-10 lg:grid-cols-[1fr_1.1fr] lg:items-center"
          data-testid="about-arfa-donate"
        >
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#F9A738]">{t("arfaAbout.donate.kicker")}</p>
            <h2 className="mt-2 text-2xl font-black sm:text-3xl">{t("arfaAbout.donate.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/85 sm:text-base">{t("arfaAbout.donate.body")}</p>
            <p className="mt-3 text-sm leading-relaxed text-white/70">{t("donate.where")}</p>
          </div>
          <div className="rounded-2xl bg-white p-5 text-[#0D1B2A] sm:p-6">
            <DonateInline from="arfa" />
          </div>
        </section>

        {/* Start */}
        <section className="mt-10 flex flex-col items-start gap-4 rounded-3xl border border-[var(--border)] bg-white p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <h2 className="text-xl font-black text-[var(--ink)]">{t("arfaAbout.cta.title")}</h2>
            <p className="mt-1 text-sm text-[var(--ink2)]">{t("arfaAbout.cta.body")}</p>
          </div>
          <Link href="/learning-box" className="inline-flex min-h-12 items-center rounded-full bg-[var(--ink)] px-6 text-sm font-bold text-white hover:opacity-90">
            {t("arfaAbout.cta.button")} →
          </Link>
        </section>
      </div>
    </div>
  );
}
