import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Award, Building2, Check, ShieldCheck } from "lucide-react";
import { accent } from "@/components/public/accent";
import LevelPicker from "@/components/learn/LevelPicker";
import Reveal from "@/components/learn/Reveal";
import HowItWorks from "@/components/learn/method/HowItWorks";
import { getCatalog } from "@/lib/learn/catalog";
import { getStudent } from "@/lib/learn/session";
import { fmtPrice } from "@/lib/learn/format";
import { PLANS, FOUNDING_PRICING } from "@/lib/payments/provider";
import { TRACK_BASE_PRICE_CENTS } from "@/lib/learn/pricing";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { loadTrackSources, localizedTracks, withTrackText } from "@/lib/i18n/sources/learn";
import TeamsOffer from "@/components/learn/team/TeamsOffer";
import ScholarSeal from "@/components/learn/scholarship/ScholarSeal";
import { DonateSection } from "@/components/donate/Donate";
import { getTeamPricing } from "@/lib/learn/team/settings";
import { pageSales, withTrackSales } from "@/lib/promotions/display";
import SalePrice from "@/components/promo/SalePrice";
import { pageMetadata } from "@/lib/seo/meta";
import JsonLd from "@/components/seo/JsonLd";
import { FaqBlock, KeyTakeaways } from "@/components/seo/AnswerBlocks";
import { academyFaq, academySummary, academyTakeaways } from "@/lib/seo/academy";
import { arfaNode, breadcrumbNode, itemListNode } from "@/lib/seo/jsonld";
import { ARFA_OG_IMAGE } from "@/lib/seo/site";
import Testimonials from "@/components/reviews/Testimonials";
import { learnAlternates, learnLangParam, learnLangPath } from "@/lib/seo/learn-lang";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ lang?: string | string[] }> };

/** ?lang=fr is the French page (lib/seo/learn-lang.ts); otherwise the visitor's language. */
async function pageLocale(searchParams: Props["searchParams"]) {
  const [lang, siteLocale] = await Promise.all([searchParams.then((p) => learnLangParam(p.lang)), getLocale()]);
  return { lang, locale: lang ?? siteLocale, siteLocale };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [{ lang, locale }, catalog] = await Promise.all([pageLocale(searchParams), getCatalog()]);
  const t = translatorFor(locale);
  // The lowest one-time price, from the same catalog the page lists.
  const live = catalog.filter((c) => c.status === "live");
  const from = live.length ? Math.min(...live.map((c) => c.priceCents)) : 0;
  return pageMetadata({
    path: learnLangPath("/arfa", lang),
    // The page's interface is translated in both languages, so both URLs are
    // real pages from the start (track texts follow as they are translated).
    languages: learnAlternates("/arfa"),
    markdown: "/arfa.md",
    locale,
    // Absolute: the title already names ARFA.
    title: t("seo.meta.arfa.title"),
    absoluteTitle: true,
    description: live.length ? t("seo.meta.arfa.description", { n: live.length, from: fmtPrice(from, locale) }) : t("learn.box.metaDescription"),
    // The academy's own preview, not the main site's.
    image: ARFA_OG_IMAGE,
  });
}

export default async function ArfaPage({ searchParams }: Props) {
  const [catalog, { lang, locale, siteLocale }, teamPricing, sales, student] = await Promise.all([getCatalog(), pageLocale(searchParams), getTeamPricing(), pageSales(), getStudent()]);
  const t = translatorFor(locale);
  const { texts, pending } = await localizedTracks(
    locale === "en" ? [] : await loadTrackSources({ slug: { in: catalog.map((c) => c.slug) } }),
    locale,
  );
  // Live automatic sale (admin: /admin_pro/promotions), read on the server.
  const tracks = withTrackSales(catalog.map((c) => withTrackText(c, texts.get(c.slug))), sales);
  const brand = t("learn.box.heroBrand");
  const monthly = PLANS.monthly;
  // The lowest one-time price among the tracks on sale.
  const onSale = tracks.filter((x) => x.status === "live").map((x) => x.salePriceCents ?? x.priceCents);
  const fromCents = onSale.length ? Math.min(...onSale) : TRACK_BASE_PRICE_CENTS;
  // Takeaways and FAQ: the facts people ask AI assistants about ARFA, from
  // the same catalog and prices this page shows (lib/seo/academy.ts).
  const money = (c: number) => fmtPrice(c, locale);
  const summary = await academySummary(tracks, sales.monthly?.saleCents ?? monthly.amount, teamPricing);

  const approach = [
    { l: t("learn.certLevel.1.name"), t: t("learn.box.approach.1.title"), d: t("learn.box.approach.1.body") },
    { l: t("learn.certLevel.2.name"), t: t("learn.box.approach.2.title"), d: t("learn.box.approach.2.body") },
    { l: t("learn.certLevel.3.name"), t: t("learn.box.approach.3.title"), d: t("learn.box.approach.3.body") },
  ];
  const includes = [1, 2, 3, 4, 5].map((n) => ({
    n: `0${n}`,
    t: t(`learn.box.includes.${n}.title`),
    d: t(`learn.box.includes.${n}.body`),
  }));

  // Real numbers for the stats strip, from the same catalog the page lists.
  const liveCount = tracks.filter((x) => x.status === "live").length;
  const firstCert = tracks.find((x) => x.status === "live")?.certificateName ?? "TIBLOGICS Certified AI Foundations";
  const em = (str: string, cls: string) =>
    accent(str, (w, i) => (
      <span key={i} className={cls}>
        {w}
      </span>
    ));

  return (
    // lang: the root <html lang> follows the visitor's cookie and cannot see
    // ?lang=, so the French page marks its own content as French.
    <div className="bg-[var(--s2)]" lang={lang ?? undefined}>
      {/* Hero: deep ink, a warm glow, the promise, and what a certificate asks of you */}
      <section className="relative overflow-hidden bg-[#0B1726] px-4 pb-16 pt-28 text-white sm:pb-24 sm:pt-36" data-testid="arfa-hero">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(45% 55% at 85% 10%, rgba(232,115,28,0.22), transparent 70%), radial-gradient(40% 50% at 5% 90%, rgba(34,81,163,0.30), transparent 70%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(60% 70% at 70% 30%, black, transparent 75%)",
            WebkitMaskImage: "radial-gradient(60% 70% at 70% 30%, black, transparent 75%)",
          }}
        />
        <div className="learn-hero relative mx-auto grid max-w-6xl gap-14 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div className="min-w-0">
            <p
              className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-[12px] font-semibold tracking-wide text-white/80 backdrop-blur"
              style={{ "--stagger-index": 0 } as React.CSSProperties}
            >
              <span className="font-dm text-[13px] font-bold tracking-[0.08em]">
                AR<span className="text-[#F9A96B]">FA</span>
              </span>
              <span className="h-3 w-px bg-white/25" aria-hidden />
              {t("arfa.p.kicker").replace(/^AI Readiness For All · /, "")}
            </p>
            {/* The brand stays in the h1 for search; the promise is the headline people read. */}
            <h1 className="mt-6 font-syne text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.02em] [text-wrap:balance] sm:text-[3.5rem] lg:text-[4rem]" style={{ "--stagger-index": 1 } as React.CSSProperties}>
              <span className="sr-only">{brand}. </span>
              {em(t("arfa.p.title"), "font-display italic text-[#F9A96B]")}
            </h1>
            <ul className="mt-7 flex flex-wrap gap-2" style={{ "--stagger-index": 2 } as React.CSSProperties} data-testid="arfa-chips">
              <li className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[13px] text-white/85" data-testid="live-sessions-badge">
                <span className="relative flex h-2 w-2" aria-hidden>
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-70 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
                </span>
                {t("arfa.p.chip.live")}
              </li>
              {(["online", "langs", "cert"] as const).map((k) => (
                <li key={k} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[13px] text-white/85" data-testid={k === "online" ? "arfa-online-badge" : undefined}>
                  <Check size={14} className="text-[#F9A96B]" aria-hidden /> {t(`arfa.p.chip.${k}`)}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center" style={{ "--stagger-index": 3 } as React.CSSProperties}>
              <Link
                data-track="cta-start-learning"
                href="/arfa/join"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#E8731C] px-7 py-3.5 text-[15px] font-semibold text-white shadow-[0_12px_30px_-12px_rgba(232,115,28,0.8)] transition-colors hover:bg-[#D2651A]"
              >
                {t("arfa.p.ctaStart")} <ArrowRight size={16} aria-hidden />
              </Link>
              <Link href="#path" className="inline-flex items-center justify-center rounded-full border border-white/25 px-6 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-white/10">
                {t("arfa.p.ctaLevel")}
              </Link>
              <Link
                href="/arfa/join?team=1"
                className="text-center text-[14px] font-semibold text-white/70 underline-offset-4 hover:text-white hover:underline sm:ml-2 sm:text-left"
                data-testid="hero-teams-cta"
              >
                {t("learn.box.teamsCta", { price: fmtPrice(Math.min(teamPricing.seatPriceCents, ...teamPricing.tiers.map((x) => x.seatPriceCents)), locale) })}
              </Link>
            </div>
            <Link
              href="/arfa/organizations"
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#F9A96B]/35 bg-[#E8731C]/10 px-4 py-2 text-[13.5px] font-semibold text-[#FBD3B0] transition-colors hover:bg-[#E8731C]/20"
              data-testid="hero-organizations"
            >
              <Building2 size={15} aria-hidden /> {t("arfa.p.org.hero")} <ArrowRight size={14} aria-hidden />
            </Link>
            <p className="mt-4 text-[13.5px] text-white/55">
              {FOUNDING_PRICING && (
                <span className="mr-2 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-[#F9A96B]">{t("learn.billing.foundingRate")}</span>
              )}
              {sales.monthly ? <SalePrice sale={sales.monthly} recurring tone="dark" className="mr-2" /> : null}
              <strong className="font-semibold text-white">{t("learn.price.perMonth", { price: fmtPrice(sales.monthly?.saleCents ?? monthly.amount, locale) })}</strong>{" "}
              {t("learn.box.heroPriceTail", { from: fmtPrice(fromCents, locale) })}
            </p>
            {/* Returning learners: one click to their tracks. Language link for search engines. */}
            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-5 text-sm" data-testid="hero-signin">
              {student ? (
                <>
                  <span className="text-white/65">{t("learn.box.welcomeBack", { name: student.name.split(" ")[0] })}</span>
                  <Link href="/learn" className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 font-semibold text-[#0B1726] hover:bg-white/90">
                    {t("learn.box.continueLearning")} <ArrowRight size={14} aria-hidden />
                  </Link>
                </>
              ) : (
                <>
                  <span className="text-white/65">{t("learn.box.haveAccount")}</span>
                  <Link href="/learn/login" className="font-semibold text-white underline-offset-4 hover:underline">
                    {t("learn.nav.signIn")} →
                  </Link>
                </>
              )}
              <Link href="/arfa/about" className="font-semibold text-[#F9A96B] hover:underline" data-testid="hero-about-arfa">
                {t("arfaAbout.link")} →
              </Link>
              {locale !== "fr" ? (
                <Link href={learnLangPath("/arfa", "fr")} hrefLang="fr" className="ml-auto text-white/50 hover:text-white">
                  {t("seo.lang.alsoIn")} <span lang="fr">Français</span>
                </Link>
              ) : lang === "fr" && siteLocale !== "fr" ? (
                <Link href="/arfa" hrefLang="en" className="ml-auto text-white/50 hover:text-white">
                  {t("seo.lang.alsoIn")} <span lang="en">English</span>
                </Link>
              ) : null}
            </div>
          </div>

          {/* What an ARFA certificate looks like, and what it asks of you */}
          <div className="relative mx-auto w-full max-w-md lg:mx-0" style={{ "--stagger-index": 2 } as React.CSSProperties} data-testid="arfa-cert-preview">
            <div aria-hidden className="absolute -inset-6 rounded-[2.5rem] bg-[#E8731C]/10 blur-3xl" />
            <div className="relative rotate-[-1.5deg] rounded-[1.75rem] bg-[#FBF8F3] p-7 text-[#0B1726] shadow-[0_50px_100px_-40px_rgba(0,0,0,0.7)] ring-1 ring-black/5 sm:p-8">
              <div className="rounded-[1.25rem] border border-[#E7DCCB] p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-dm text-[11px] font-bold uppercase tracking-[0.2em] text-[#B4561A]">{t("arfa.p.cert.label")}</p>
                    <p className="mt-1 font-dm text-[18px] font-bold tracking-[0.06em]">
                      AR<span className="text-[#E8731C]">FA</span>
                    </p>
                  </div>
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#F9A96B] to-[#C2611A] text-white shadow-[0_8px_20px_-8px_rgba(194,97,26,0.7)] ring-4 ring-[#FBEEE2]" aria-hidden>
                    <Award size={24} />
                  </span>
                </div>
                <p className="mt-6 font-dm text-[12px] text-[#6B7889]">{t("arfa.p.cert.awarded")}</p>
                <p className="mt-0.5 font-display text-[28px] italic leading-tight text-[#0B1726]/70">{t("arfa.p.cert.you")}</p>
                <p className="mt-4 font-syne text-[19px] font-semibold leading-snug">{firstCert}</p>
                <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#E9F5EE] px-2.5 py-1 font-dm text-[12px] font-semibold text-[#1E7A4F]">
                  <ShieldCheck size={13} aria-hidden /> {t("arfa.p.cert.verified")}
                </p>
              </div>
              <p className="mt-5 font-dm text-[12px] font-semibold uppercase tracking-[0.14em] text-[#6B7889]">{t("arfa.p.cert.note")}</p>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                {[1, 2, 3, 4].map((n) => (
                  <li key={n} className="flex items-start gap-2 font-dm text-[13px] leading-snug text-[#3A4A5E]">
                    <Check size={14} className="mt-0.5 shrink-0 text-[#1E7A4F]" aria-hidden /> {t(`arfa.p.cert.req.${n}`)}
                  </li>
                ))}
              </ul>
            </div>

            {/* The Tilo Vision Scholarship, in the first screen */}
            <div
              className="relative mt-8 flex items-start gap-4 rounded-[1.25rem] border border-white/15 bg-white/[0.06] p-5 backdrop-blur-sm sm:mt-10"
              data-testid="hero-scholarship"
            >
              <span className="shrink-0 rounded-full bg-white p-0.5 shadow-[0_8px_24px_-10px_rgba(232,115,28,0.7)]">
                <ScholarSeal size={44} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F9A96B]">{t("arfa.p.sch.kicker")}</p>
                <p className="mt-1 font-syne text-[17px] font-semibold leading-snug text-white">{t("arfa.p.sch.title")}</p>
                <p className="mt-1 text-[13.5px] leading-relaxed text-white/65">{t("arfa.p.sch.body")}</p>
                <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px] font-semibold">
                  <Link href="/tilo-vision-scholarship" className="inline-flex items-center gap-1 text-[#F9A96B] hover:underline" data-testid="hero-scholarship-apply">
                    {t("arfa.p.sch.apply")} <ArrowRight size={13} aria-hidden />
                  </Link>
                  <Link href="/arfa/about#sponsor" className="text-white/80 hover:text-white hover:underline">
                    {t("arfa.p.sch.sponsor")}
                  </Link>
                  <Link href="/arfa/about#scholarship" className="text-white/80 hover:text-white hover:underline" data-testid="hero-scholarship-story">
                    {t("arfa.p.sch.story")}
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Real numbers, from the catalog */}
      <section className="border-b border-[var(--border)] bg-white px-4" aria-label={t("arfa.p.glance")}>
        <dl className="mx-auto grid max-w-6xl grid-cols-2 divide-[var(--border)] py-6 sm:grid-cols-4 sm:divide-x" data-testid="arfa-stats">
          {[
            { v: String(liveCount), l: t("arfa.p.stat.tracks") },
            { v: "3", l: t("arfa.p.stat.levels") },
            { v: summary.maxHours > 0 ? `${summary.minHours}–${summary.maxHours}` : "—", l: t("arfa.p.stat.hours") },
            { v: "2", l: t("arfa.p.stat.langs") },
          ].map((x) => (
            <div key={x.l} className="px-4 py-3 text-center sm:px-6">
              <dt className="sr-only">{x.l}</dt>
              <dd className="font-syne text-[30px] font-semibold leading-none tracking-[-0.02em] text-[var(--ink)]">{x.v}</dd>
              <dd className="mt-1.5 text-[13px] text-[var(--ink3)]">{x.l}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* About ARFA: what it is, why it exists, what it stands for (the full story: /arfa/about) */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:pt-20" id="about" data-testid="arfa-about">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-start">
          <div>
            <p className="section-tag">{t("arfaAbout.kicker")}</p>
            <h2 className="mt-3 font-syne text-[2rem] font-semibold leading-[1.1] tracking-[-0.015em] text-[var(--ink)] sm:text-[2.6rem]">
              AR<span className="text-[#B4561A]">FA</span>: <span className="font-display italic font-semibold text-[#B4561A]">{t("arfaAbout.title")}</span>
            </h2>
            <p className="mt-5 text-[17px] leading-relaxed text-[var(--ink)]">{t("arfaAbout.lead")}</p>
            <p className="mt-4 text-[15.5px] leading-relaxed text-[var(--ink2)]">{t("arfaAbout.what.p1")}</p>
            <Link href="/arfa/about" className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-[var(--ink)] underline-offset-4 hover:underline" data-testid="arfa-about-more">
              {t("arfa.p.about.more")} <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
          <div className="relative overflow-hidden rounded-[1.75rem] bg-[#0B1726] p-7 text-white sm:p-8">
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-[#E8731C]/25 blur-3xl" />
            <p className="relative text-[11.5px] font-bold uppercase tracking-[0.2em] text-[#F9A96B]">{t("arfaAbout.mission.title")}</p>
            <p className="relative mt-3 font-syne text-[1.35rem] font-semibold leading-snug sm:text-[1.5rem]">{t("arfaAbout.mission.body")}</p>
            <ul className="relative mt-7 grid gap-x-6 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <li key={n}>
                  <p className="flex items-center gap-2 text-[14.5px] font-semibold">
                    <Check size={15} className="text-[#F9A96B]" aria-hidden /> {t(`arfaAbout.values.${n}.title`)}
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-white/65">{t(`arfaAbout.values.${n}.body`)}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {/* The scholarship, as part of the story */}
        <div className="mt-8 flex flex-col gap-5 rounded-[1.5rem] border border-[#F1D9C3] bg-gradient-to-r from-[#FFF8F1] to-white p-6 sm:flex-row sm:items-center sm:p-7" data-testid="arfa-about-scholarship">
          <ScholarSeal size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-[#B4561A]">{t("arfaAbout.scholar.kicker")}</p>
            <p className="mt-1 font-syne text-[1.3rem] font-semibold text-[var(--ink)]">{t("arfaAbout.scholar.title")}</p>
            <p className="mt-1.5 max-w-3xl text-[14.5px] leading-relaxed text-[var(--ink2)]">{t("arfaAbout.scholar.lead")}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:items-end">
            <Link href="/tilo-vision-scholarship" className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0B1726] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#13294B]">
              {t("arfaAbout.scholar.apply")} <ArrowRight size={14} aria-hidden />
            </Link>
            <Link href="/arfa/about#sponsor" className="text-center text-[13.5px] font-semibold text-[#B4561A] hover:underline">
              {t("arfa.p.sch.sponsor")}
            </Link>
          </div>
        </div>
      </section>

      {/* Organizations: offer ARFA to members, staff or a community */}
      <section className="mx-auto max-w-6xl px-4 pt-10" data-testid="arfa-org-band">
        <div className="flex flex-col gap-5 rounded-[1.5rem] border border-[var(--border)] bg-white p-6 shadow-[0_20px_50px_-35px_rgba(11,23,38,0.35)] sm:p-8 md:flex-row md:items-center">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--orange-light)] text-[#B4561A]">
            <Building2 size={22} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-[#B4561A]">{t("arfa.p.org.kicker")}</p>
            <h2 className="mt-1 font-syne text-[1.35rem] font-semibold leading-snug tracking-[-0.01em] text-[var(--ink)] sm:text-[1.55rem]">{t("arfa.p.org.title")}</h2>
            <p className="mt-1.5 max-w-2xl text-[14.5px] leading-relaxed text-[var(--ink2)]">{t("arfa.p.org.body")}</p>
          </div>
          <Link
            href="/arfa/organizations"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#0B1726] px-5 py-3 text-[14px] font-semibold text-white hover:bg-[#13294B]"
            data-testid="org-band-cta"
          >
            {t("arfa.p.org.cta")} <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      </section>

      {pending && (
        <p role="status" className="mx-auto mt-6 max-w-6xl px-4 text-xs text-[var(--ink3)]">
          {t("common.translationPending")}
        </p>
      )}

      {/* The certification path, the specialist tracks, and the questions
          that point at one of them */}
      <section id="path" className="mx-auto max-w-6xl scroll-mt-28 px-4 pt-16 sm:pt-20">
        <p className="section-tag">{t("learn.box.pathEyebrow")}</p>
        <h2 className="mt-3 font-syne text-[2rem] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)] sm:text-[2.5rem]">{t("learn.box.pathTitle")}</h2>
        <p className="mt-4 max-w-3xl text-[17px] leading-relaxed text-[var(--ink)]" data-testid="arfa-handson">{t("arfa.p.lead")}</p>
        <p className="mt-3 max-w-2xl text-[15.5px] leading-relaxed text-[var(--ink2)]">{t("learn.box.pathBody")}</p>
        <div className="mt-10">
          <LevelPicker tracks={tracks} />
        </div>
      </section>

      {/* Systems thinking */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:pt-20">
        <div className="relative grid gap-8 overflow-hidden rounded-[2rem] bg-[#0B1726] p-8 text-white sm:p-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#E8731C]/20 blur-3xl" />
          <div className="relative">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.2em] text-[#F9A96B]">{t("learn.box.approachEyebrow")}</p>
            <h2 className="mt-3 font-syne text-[1.75rem] font-semibold leading-tight tracking-[-0.01em] sm:text-[2.1rem]">{t("learn.box.approachTitle")}</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-white/70">{t("learn.box.approachBody")}</p>
          </div>
          <ul className="relative grid gap-3 sm:grid-cols-3">
            {approach.map((x) => (
              <li key={x.l} className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F9A96B]">{x.l}</p>
                <p className="mt-1.5 text-[15px] font-semibold">{x.t}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/65">{x.d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How ARFA works: the Learning Loop, Daily Review, Portfolio */}
      <HowItWorks />

      {tracks.length === 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-14">
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-white p-12 text-center">
            <h2 className="text-lg font-bold text-[var(--ink)]">{t("learn.box.emptyTitle")}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink2)]">
              {t("learn.box.emptyBody")}{" "}
              <Link href="/contact" className="font-semibold text-[var(--blue2)] underline">
                {t("learn.box.emptyContact")}
              </Link>
            </p>
          </div>
        </section>
      )}

      {/* What every track includes */}
      <section className="mt-16 border-y border-[var(--border)] bg-white px-4 py-16 sm:mt-20 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-syne text-[1.75rem] font-semibold tracking-[-0.01em] text-[var(--ink)] sm:text-[2.1rem]">{t("learn.box.includesTitle")}</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {includes.map((x, i) => (
              <Reveal key={x.n} delay={i * 80}>
                <div className="learn-lift h-full rounded-2xl border border-[var(--border)] bg-[var(--s2)] p-6">
                  <span className="font-syne text-[22px] font-semibold text-[#B4561A]">{x.n}</span>
                  <h3 className="mt-3 text-[15px] font-semibold text-[var(--ink)]">{x.t}</h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--ink2)]">{x.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Real ARFA learner reviews, approved by staff. Nothing renders until one is. */}
      <Testimonials scope="arfa" locale={locale} />

      {/* Learning together: teams, organizations, the scholarship, giving */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:py-20" data-testid="arfa-together">
        <p className="section-tag">{t("arfa.p.together.kicker")}</p>
        <h2 className="mt-3 max-w-3xl font-syne text-[1.9rem] font-semibold leading-tight tracking-[-0.015em] text-[var(--ink)] [text-wrap:balance] sm:text-[2.4rem]">
          {em(t("arfa.p.together.title"), "font-display italic text-[#B4561A]")}
        </h2>
        <p className="mt-3 max-w-2xl text-[15.5px] leading-relaxed text-[var(--ink2)]">{t("arfa.p.together.lead")}</p>
        <div className="mt-10">
          <TeamsOffer mode="link" seatPriceCents={teamPricing.seatPriceCents} minSeats={teamPricing.minSeats} />
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {/* Organizations: a custom package (governments, NGOs, schools, companies) */}
          <Link
            href="/arfa/organizations"
            className="group flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-white p-6 transition-shadow hover:shadow-[0_20px_40px_-24px_rgba(11,23,38,0.35)]"
            data-testid="academy-organizations"
          >
            <span className="flex items-center gap-2">
              <span className="text-lg font-semibold text-[var(--ink)]">{t("learn.org.card.title")}</span>
              <span className="rounded-full bg-[#0B1726] px-2 py-0.5 text-[11px] font-bold text-white">{t("learn.org.card.badge")}</span>
            </span>
            <span className="text-[14px] leading-relaxed text-[var(--ink2)]">{t("learn.org.card.body")}</span>
            <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-[14px] font-semibold text-[var(--ink)]">
              {t("learn.org.card.cta")} <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
          {/* The Tilo Vision Scholarship (/tilo-vision-scholarship) */}
          <Link
            href="/tilo-vision-scholarship"
            className="group flex flex-col gap-3 rounded-2xl border border-[#F1D9C3] bg-gradient-to-br from-[#FFF8F1] to-white p-6 transition-shadow hover:shadow-[0_20px_40px_-24px_rgba(180,86,26,0.4)]"
            data-testid="academy-scholarship"
          >
            <span className="flex items-center gap-3">
              <ScholarSeal size={44} />
              <span className="text-lg font-semibold text-[var(--ink)]">{t("learn.scholarApply.promo.title")}</span>
            </span>
            <span className="text-[14px] leading-relaxed text-[var(--ink2)]">{t("learn.scholarApply.promo.body")}</span>
            <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-[14px] font-semibold text-[#B4561A]">
              {t("learn.scholarApply.cta")} <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
        </div>
        <p className="mt-4 text-sm text-[var(--ink2)]">
          <Link href="/arfa/about#scholarship" className="font-semibold text-[#B4561A] hover:underline" data-testid="academy-about-link">
            {t("arfaAbout.link")}: {t("arfaAbout.menu.scholarship")} →
          </Link>
        </p>
        <div className="mt-6">
          <DonateSection from="arfa" />
        </div>
      </section>

      {/* At a glance + FAQ: visible answers, repeated as structured data */}
      <section className="border-t border-[var(--border)] bg-white px-4 py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <KeyTakeaways title={t("arfa.p.glance")} items={academyTakeaways(t, summary, money)} />
          </div>
          <FaqBlock title={t("seo.faq")} path={learnLangPath("/arfa", lang)} items={academyFaq(t, summary, money)} />
        </div>
      </section>

      {/* The last word: start */}
      <section className="px-4 pb-20">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-[#0B1726] px-6 py-14 text-center text-white sm:px-12 sm:py-16" data-testid="arfa-final-cta">
          <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(50% 80% at 50% 0%, rgba(232,115,28,0.25), transparent 70%)" }} />
          <h2 className="relative font-syne text-[2rem] font-semibold leading-tight tracking-[-0.015em] [text-wrap:balance] sm:text-[2.6rem]">
            {em(t("arfa.p.final.title"), "font-display italic text-[#F9A96B]")}
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-[15.5px] leading-relaxed text-white/70">{t("arfa.p.final.lead")}</p>
          <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/arfa/join" data-track="cta-start-learning-final" className="inline-flex items-center gap-2 rounded-full bg-[#E8731C] px-7 py-3.5 text-[15px] font-semibold text-white hover:bg-[#D2651A]">
              {t("arfa.p.ctaStart")} <ArrowRight size={16} aria-hidden />
            </Link>
            <Link href="/arfa/join?team=1" className="text-[14px] font-semibold text-white/75 underline-offset-4 hover:text-white hover:underline">
              {t("arfa.p.final.teams")}
            </Link>
          </div>
        </div>
      </section>

      <JsonLd
        data={[
          arfaNode(),
          itemListNode({
            name: t("learn.box.metaTitle"),
            path: "/arfa",
            items: tracks.filter((x) => x.status === "live").map((x) => ({ url: `/arfa/${x.slug}`, name: x.title })),
          }),
          breadcrumbNode([
            { name: t("seo.home"), path: "/" },
            { name: t("seo.academy"), path: learnLangPath("/arfa", lang) },
          ]),
        ]}
      />
    </div>
  );
}
