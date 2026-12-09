import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bot, CheckCircle2, Radar, Sparkles, Wrench, Search, ShieldCheck } from "lucide-react";
import { getLocale, getT } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo/meta";
import { formatMoney } from "@/lib/blueprint/config";
import { freeFirstScan, reportCents } from "@/lib/agent-ready/prices";
import { FaqBlock } from "@/components/seo/AnswerBlocks";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbNode, serviceNode, webPageNode } from "@/lib/seo/jsonld";
import AgentHeroScanner from "@/components/public/AgentHeroScanner";

// /ai-visibility: the service of getting a business found, referenced and
// recommended by AI assistants and AI search (GEO / AEO): free scans, the fix
// kit (do it yourself) or done-for-you fixes, and monitoring. In English,
// French and Swahili, each with its own URL (lib/seo/site-lang.ts).

const FAQ = [1, 2, 3, 4, 5];
const FIXES = [1, 2, 3, 4, 5, 6, 7, 8];

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return pageMetadata({
    path: "/ai-visibility",
    locale,
    title: t("vis.meta.title"),
    absoluteTitle: true,
    description: t("vis.meta.description"),
    cardKicker: "AI visibility",
    keywords: [
      "AI visibility", "generative engine optimization", "GEO", "answer engine optimization", "AEO", "AI SEO",
      "ChatGPT SEO", "Google AI Overviews", "Perplexity", "llms.txt", "AI agent readiness", "agentic commerce",
    ],
  });
}

export default async function AiVisibilityPage() {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const report = reportCents();
  const lang = locale === "en" ? "" : `?lang=${locale}`;
  return (
    <div className="bg-[#F4F7FB] pb-20" data-testid="ai-visibility">
      <JsonLd
        data={[
          webPageNode({ path: "/ai-visibility", name: t("vis.meta.title"), description: t("vis.meta.description"), inLanguage: locale }),
          serviceNode({ name: t("vis.meta.title"), description: t("vis.lead"), path: "/ai-visibility", serviceType: "AI visibility (generative engine optimization)" }),
          breadcrumbNode([
            { name: t("seo.home"), path: "/" },
            { name: "Services", path: "/services" },
            { name: t("vis.kicker"), path: "/ai-visibility" },
          ]),
        ]}
      />

      {/* Hero, with the check itself */}
      <section className="bg-[#0D1B2A] pb-14 pt-32 text-white sm:pt-36">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:px-8">
          <div>
            <p className="font-dm text-xs font-bold uppercase tracking-[0.18em] text-[#F47C20]">{t("vis.kicker")}</p>
            <h1 className="mt-3 font-syne text-3xl font-extrabold leading-tight sm:text-5xl">{t("vis.h1")}</h1>
            <p className="mt-5 max-w-2xl font-dm text-[16px] leading-relaxed text-white/80">{t("vis.lead")}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={`/book?topic=ai-visibility`} data-track="cta-visibility-book" className="inline-flex items-center gap-2 rounded-xl bg-[#F47C20] px-5 py-3 font-dm text-[15px] font-bold text-white hover:bg-[#E06A0E]">
                {t("vis.ctaBook")} <ArrowRight size={17} aria-hidden />
              </Link>
              <Link href={`/tools/scanner${lang}`} data-track="cta-visibility-scanner" className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3 font-dm text-[15px] font-semibold text-white hover:bg-white/10">
                <Search size={16} aria-hidden /> {t("vis.ctaScan")}
              </Link>
            </div>
            <p className="mt-5 font-dm text-sm text-white/60">{t("vis.who")}</p>
          </div>
          <AgentHeroScanner reportPrice={report ? formatMoney(report, locale) : null} freeFirst={freeFirstScan()} track="cta-visibility-agent-scan" />
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-12 px-4 pt-14 sm:px-6 lg:px-8">
        {/* Why */}
        <section>
          <h2 className="font-syne text-2xl font-extrabold text-[#0D1B2A] sm:text-3xl">{t("vis.why.title")}</h2>
          <ul className="mt-5 grid gap-4 md:grid-cols-3">
            {[Bot, ShieldCheck, Sparkles].map((Icon, i) => (
              <li key={i} className="rounded-2xl border border-[#D2DCE8] bg-white p-5">
                <Icon size={22} className="text-[#F47C20]" aria-hidden />
                <p className="mt-3 font-dm text-[15px] leading-relaxed text-[#3A4A5C]">{t(`vis.why.${i + 1}`)}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* How */}
        <section>
          <h2 className="font-syne text-2xl font-extrabold text-[#0D1B2A] sm:text-3xl">{t("vis.how.title")}</h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            {[Radar, Wrench, ShieldCheck].map((Icon, i) => (
              <li key={i} className="rounded-2xl border border-[#D2DCE8] bg-white p-5">
                <p className="flex items-center gap-2 font-syne text-lg font-bold text-[#0D1B2A]">
                  <Icon size={20} className="text-[#2251A3]" aria-hidden /> {t(`vis.how.${i + 1}.t`)}
                </p>
                <p className="mt-2 font-dm text-[15px] leading-relaxed text-[#3A4A5C]">{t(`vis.how.${i + 1}.b`)}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* What we fix */}
        <section className="rounded-2xl border border-[#D2DCE8] bg-white p-6 sm:p-8">
          <h2 className="font-syne text-2xl font-extrabold text-[#0D1B2A] sm:text-3xl">{t("vis.fix.title")}</h2>
          <ul className="mt-5 grid gap-3 md:grid-cols-2">
            {FIXES.map((n) => (
              <li key={n} className="flex gap-2.5 font-dm text-[15px] leading-relaxed text-[#3A4A5C]">
                <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-[#1E9E6A]" aria-hidden /> {t(`vis.fix.${n}`)}
              </li>
            ))}
          </ul>
        </section>

        {/* Do it yourself or done for you */}
        <section>
          <h2 className="font-syne text-2xl font-extrabold text-[#0D1B2A] sm:text-3xl">{t("vis.options.title")}</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="flex flex-col rounded-2xl border border-[#D2DCE8] bg-white p-6">
              <p className="font-syne text-xl font-bold text-[#0D1B2A]">{t("vis.options.diy.t")}</p>
              <p className="mt-2 flex-1 font-dm text-[15px] leading-relaxed text-[#3A4A5C]">{t("vis.options.diy.b")}</p>
              <Link href={`/tools/ai-agent-ready${lang}`} data-track="cta-visibility-kit" className="mt-4 inline-flex items-center gap-1.5 font-dm text-[15px] font-bold text-[#2251A3] hover:underline">
                {t("vis.ctaScan")} <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
            <div className="flex flex-col rounded-2xl border-2 border-[#F47C20] bg-white p-6">
              <p className="font-syne text-xl font-bold text-[#0D1B2A]">{t("vis.options.dfy.t")}</p>
              <p className="mt-2 flex-1 font-dm text-[15px] leading-relaxed text-[#3A4A5C]">{t("vis.options.dfy.b")}</p>
              <Link href={`/book?topic=ai-visibility`} data-track="cta-visibility-dfy" className="btn-primary mt-4 justify-center rounded-xl px-5 py-3">
                {t("vis.ctaBook")}
              </Link>
            </div>
          </div>
        </section>

        <FaqBlock title={t("seo.faq")} path="/ai-visibility" items={FAQ.map((n) => ({ q: t(`vis.faq.${n}.q`), a: t(`vis.faq.${n}.a`) }))} />
      </div>
    </div>
  );
}
