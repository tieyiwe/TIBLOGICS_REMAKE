import type { Metadata } from "next";
import Link from "next/link";
import Hero from "@/components/public/Hero";
import Spotlight, { type SpotSlide } from "@/components/public/Spotlight";
import AiVsHumans from "@/components/public/AiVsHumans";
import { trafficEntries } from "@/lib/ai-traffic";
import AgentHeroScanner from "@/components/public/AgentHeroScanner";
import HeroScanner from "@/components/public/HeroScanner";
import { formatMoney } from "@/lib/blueprint/config";
import { freeFirstScan, reportCents } from "@/lib/agent-ready/prices";
import { ArrowRight, Bot, Zap, Brain, BookOpen, HeartPulse, Package, GraduationCap } from "lucide-react";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo/meta";
import { FaqBlock } from "@/components/seo/AnswerBlocks";
import JsonLd from "@/components/seo/JsonLd";
import { webPageNode } from "@/lib/seo/jsonld";
import { ORG_ID } from "@/lib/seo/site";
import Testimonials from "@/components/reviews/Testimonials";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = translatorFor(locale);
  return pageMetadata({
    path: "/",
    locale,
    // The layout template appends " | TIBLOGICS", so naming the brand here
    // repeated it in every search result.
    title: t("home.meta.title"),
    description: t("home.meta.description"),
    socialTitle: t("home.meta.ogTitle"),
    socialDescription: t("home.meta.ogDescription"),
    keywords: [
      "AI implementation agency", "AI agents", "workflow automation", "AI consulting",
      "digital transformation", "AI for small business", "LLM integration", "AI strategy",
      "web development", "mobile development", "cybersecurity", "data analytics", "TIBLOGICS",
    ],
  });
}

/** The questions people ask search and AI assistants about the company. */
const HOME_FAQ = [1, 5, 2, 3, 4];

// Text lives in home.services.<key>.name / .desc
const featuredServices = [
  { icon: Bot, key: "ai", color: "#2251A3" },
  { icon: Zap, key: "automation", color: "#F47C20" },
  { icon: Brain, key: "strategy", color: "#0F6E56" },
];

const featuredProducts = [
  // Icons rather than emoji: emoji render differently on every platform and are
  // the quickest way for a page to read as a template.
  // Product names stay in English; descriptions are home.products.<key>.
  { name: "InStory", key: "instory", icon: BookOpen, color: "#2251A3", tag: "edtech" },
  { name: "CareFlow AI", key: "careflow", icon: HeartPulse, color: "#0F6E56", tag: "healthtech" },
  { name: "ShipFrica", key: "shipfrica", icon: Package, color: "#F47C20", tag: "logistics" },
  { name: "AI Academy", key: "academy", icon: GraduationCap, color: "#7c3aed", tag: "edtech" },
];

export default async function HomePage() {
  const locale = await getLocale();
  const t = translatorFor(locale);
  const traffic = (await trafficEntries())[0];
  const report = reportCents();
  return (
    <>
      <Hero />

      {/* Spotlight: the AI agent scan, ARFA, the scholarship, our services */}
      <Spotlight
        slides={(
          [
            ["agent", "/tools/ai-agent-ready"],
            ["arfa", "/learning-box"],
            ["tilo", "/tilo-vision-scholarship"],
            ["services", "/services"],
          ] as const
        ).map(([id, href]): SpotSlide => ({
          id,
          href,
          kicker: t(`home.p.spot.${id}.kicker`),
          title: t(`home.p.spot.${id}.title`),
          body: t(`home.p.spot.${id}.body`),
          cta: t(`home.p.spot.${id}.cta`),
          points: [1, 2, 3].map((n) => t(`home.p.spot.${id}.p${n}`)),
        }))}
        labels={{
          region: t("home.p.spot.region"),
          prev: t("home.p.spot.prev"),
          next: t("home.p.spot.next"),
          pause: t("home.p.spot.pause"),
          play: t("home.p.spot.play"),
          slide: t("home.p.spot.slide"),
        }}
      />

      {/* What we do: three core services and the rest as quick links */}
      <section className="border-t border-[#ECE6DC] bg-white py-20 sm:py-28" data-testid="home-services">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead tag={t("home.p.services.kicker")} title={t("home.p.services.title")} lead={t("home.p.services.lead")} link={{ href: "/services", label: t("home.p.services.all") }} />
          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
            {featuredServices.map((svc, i) => {
              const Icon = svc.icon;
              return (
                <Link
                  key={svc.key}
                  href="/services"
                  className="group relative flex flex-col overflow-hidden rounded-[1.5rem] border border-[#ECE6DC] bg-[#FDFCFA] p-7 transition-all duration-300 hover:-translate-y-1 hover:border-[#DCD2C3] hover:bg-white hover:shadow-[0_32px_64px_-32px_rgba(11,23,38,0.3)] sm:p-8"
                >
                  <span className="font-dm text-[12px] font-semibold tracking-[0.2em] text-[#B4560F]">0{i + 1}</span>
                  <span className="mt-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B1726] text-white">
                    <Icon size={21} aria-hidden />
                  </span>
                  <h3 className="mt-6 font-syne text-[1.35rem] font-semibold tracking-tight text-[#0B1726]">{t(`home.services.${svc.key}.name`)}</h3>
                  <p className="mt-2.5 flex-1 font-dm text-[15px] leading-relaxed text-[#5A6A7E]">{t(`home.services.${svc.key}.desc`)}</p>
                  <span className="mt-7 inline-flex items-center gap-1.5 font-dm text-[14px] font-semibold text-[#0B1726]">
                    {t("home.services.more")}
                    <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <span className="mr-1 font-dm text-[13px] font-semibold text-[#7E8DA0]">{t("home.p.services.more")}</span>
            {MORE_SERVICES.map((k) => (
              <Link key={k} href={k === "visibility" ? "/ai-visibility" : "/services"} className="rounded-full border border-[#E2DBD0] bg-white px-3.5 py-1.5 font-dm text-[13px] font-medium text-[#3A4A5C] transition-colors hover:border-[#0B1726] hover:text-[#0B1726]">
                {k === "visibility" ? t("vis.kicker") : t(`site.footer.svc.${k}`)}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How we work: four steps */}
      <section className="py-20 sm:py-28" data-testid="home-how">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead tag={t("home.p.how.kicker")} title={t("home.p.how.title")} />
          <ol className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-[1.5rem] border border-[#E7E0D5] bg-[#E7E0D5] sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <li key={n} className="flex flex-col bg-[#FBFAF7] p-7 sm:p-8">
                <span className="font-display text-[2.4rem] italic leading-none text-[#C2611A]">0{n}</span>
                <h3 className="mt-5 font-syne text-xl font-semibold text-[#0B1726]">{t(`home.p.how.${n}.title`)}</h3>
                <p className="mt-2 font-dm text-[14.5px] leading-relaxed text-[#5A6A7E]">{t(`home.p.how.${n}.body`)}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex justify-center">
            <Link href="/book" className="btn-primary" data-track="cta-book-call-how">
              {t("home.p.ctaBook")} <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* AI agents vs humans: the latest published figure (Admin > AI Times > AI vs Humans). */}
      <section className="relative overflow-hidden bg-[#0B1726] py-20 sm:py-24" data-testid="home-aivh">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(50% 60% at 15% 0%, rgba(232,115,28,0.14), transparent 70%), radial-gradient(45% 55% at 90% 100%, rgba(34,81,163,0.28), transparent 70%)" }}
        />
        <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <AiVsHumans entry={traffic} />
        </div>
      </section>

      {/* Free tools: the two scans */}
      <section className="py-20 sm:py-28" data-testid="home-tools">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead tag={t("home.p.scan.kicker")} title={t("home.p.scan.title")} lead={t("home.p.scan.lead")} />
          <div className="mt-12 grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:gap-6" data-testid="home-scanners">
            <AgentHeroScanner reportPrice={report ? formatMoney(report, locale) : null} freeFirst={freeFirstScan()} />
            <HeroScanner compact />
          </div>
        </div>
      </section>

      {/* Built in-house: our own products */}
      <section className="border-y border-[#ECE6DC] bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead tag={t("home.p.products.kicker")} title={t("home.p.products.title")} lead={t("home.p.products.lead")} link={{ href: "/products", label: t("home.products.all").replace(/\s*→\s*$/, "") }} />
          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((p) => (
              <Link
                key={p.name}
                href="/products"
                className="group flex flex-col rounded-[1.5rem] border border-[#ECE6DC] bg-[#FDFCFA] p-6 transition-all duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-[0_32px_64px_-32px_rgba(11,23,38,0.3)]"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#EFE7DB] bg-white" style={{ color: p.color }}>
                    <p.icon size={20} aria-hidden />
                  </span>
                  <span className="font-dm text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7E8DA0]">{t(`home.products.tag.${p.tag}`)}</span>
                </div>
                <h3 className="mt-6 font-syne text-lg font-semibold text-[#0B1726]">{p.name}</h3>
                <p className="mt-1.5 flex-1 font-dm text-[14px] leading-relaxed text-[#5A6A7E]">{t(`home.products.${p.key}`)}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 font-dm text-[14px] font-semibold text-[#0B1726]">
                  {t("home.products.more")}
                  <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Train your people: the academy and the organizations program */}
      <section className="py-20 sm:py-24" data-testid="home-academy">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#13294B] to-[#0B1726] p-8 text-white sm:p-12 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <p className="font-dm text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F4A261]">{t("home.p.academy.kicker")}</p>
              <h2 className="mt-3 font-syne text-3xl font-semibold tracking-tight sm:text-4xl">{t("home.p.academy.title")}</h2>
              <p className="mt-4 max-w-xl font-dm text-[15.5px] leading-relaxed text-[#C3CDD9]">{t("home.p.academy.body")}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-end">
              <Link href="/learning-box" className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 font-dm text-[15px] font-semibold text-[#0B1726] transition-colors hover:bg-[#F6F1EA]">
                {t("home.p.academy.cta")} <ArrowRight size={16} aria-hidden />
              </Link>
              <Link href="/learning-box/organizations" className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-6 py-3 font-dm text-[15px] font-semibold text-white transition-colors hover:border-white/60">
                {t("home.p.academy.org")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Real client reviews, approved by staff. Nothing renders until one is. */}
      <Testimonials scope="site" locale={locale} />

      {/* FAQ: heading beside the answers; repeated as FAQPage structured data */}
      <section className="border-t border-[#ECE6DC] bg-white py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:px-8">
          <div>
            <p className="section-tag">{t("home.faq.tag")}</p>
            <h2 className="mt-4 font-syne text-3xl font-semibold tracking-tight text-[#0B1726] sm:text-4xl">{t("seo.faq")}</h2>
            <p className="mt-4 max-w-md font-dm text-base leading-relaxed text-[#5A6A7E]">{t("home.faq.intro")}</p>
            <Link href="/contact" className="mt-6 inline-flex items-center gap-1.5 font-dm text-sm font-semibold text-[#0B1726] hover:text-[#B4560F]">
              {t("home.faq.contact")} <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
          <FaqBlock bare title={t("seo.faq")} path="/" items={HOME_FAQ.map((n) => ({ q: t(`seo.home.faq.${n}.q`), a: t(`seo.home.faq.${n}.a`) }))} />
        </div>
      </section>
      <JsonLd data={webPageNode({ path: "/", name: t("home.meta.ogTitle"), description: t("home.meta.description"), about: ORG_ID, inLanguage: locale })} />
    </>
  );
}

const MORE_SERVICES = ["web", "mobile", "security", "data", "visibility", "training"] as const;

function SectionHead({ tag, title, lead, link }: { tag: string; title: string; lead?: string; link?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className="section-tag">{tag}</p>
        <h2 className="mt-4 font-syne text-[2rem] font-semibold leading-[1.1] tracking-[-0.015em] text-[#0B1726] sm:text-[2.6rem]">{title}</h2>
        {lead && <p className="mt-4 max-w-xl font-dm text-[16px] leading-relaxed text-[#5A6A7E]">{lead}</p>}
      </div>
      {link && (
        <Link href={link.href} className="group inline-flex shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded-full border border-[#E2DBD0] bg-white px-4 py-2 font-dm text-[14px] font-semibold text-[#0B1726] transition hover:border-[#0B1726] sm:self-auto">
          {link.label}
          <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}
