import type { Metadata } from "next";
import Link from "next/link";
import Hero from "@/components/public/Hero";
import AiVsHumans from "@/components/public/AiVsHumans";
import { trafficEntries } from "@/lib/ai-traffic";
import AIBanner from "@/components/public/AIBanner";
import { ArrowRight, Bot, Zap, Brain, BookOpen, HeartPulse, Package, GraduationCap } from "lucide-react";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo/meta";
import { FaqBlock } from "@/components/seo/AnswerBlocks";
import JsonLd from "@/components/seo/JsonLd";
import { webPageNode } from "@/lib/seo/jsonld";
import { ORG_ID } from "@/lib/seo/site";
import Testimonials from "@/components/reviews/Testimonials";

const SERVICE_COUNT = 9;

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
  const serviceCount = SERVICE_COUNT.toLocaleString(locale);
  const traffic = (await trafficEntries())[0];
  return (
    <>
      <Hero />
      {/* StatsBar is not rendered: all four of its values are hardcoded null in
          components/public/StatsBar.tsx, so it drew a navy band of labels with no
          numbers above them, directly above a panel that does show real figures.
          Put the real numbers in that file and restore this line. */}

      {/* AI agents vs humans: a dark band, the latest published figure
          (Admin > AI Times > AI vs Humans). */}
      <section className="relative overflow-hidden bg-[#08121D] py-20 sm:py-24" data-testid="home-aivh">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 60% at 15% 0%, rgba(244,124,32,0.16), transparent 70%), radial-gradient(45% 55% at 90% 100%, rgba(34,81,163,0.30), transparent 70%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.7) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
            maskImage: "radial-gradient(70% 70% at 50% 50%, black, transparent)",
            WebkitMaskImage: "radial-gradient(70% 70% at 50% 50%, black, transparent)",
          }}
        />
        <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <AiVsHumans entry={traffic} />
        </div>
      </section>

      {/* How an engagement starts */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <AIBanner />
        </div>
      </section>

      {/* Services teaser */}
      <section className="bg-[#F6F8FB] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead
            tag={t("home.services.tag")}
            title={t("home.services.title")}
            link={{ href: "/services", label: t("home.services.all", { n: serviceCount }) }}
          />
          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {featuredServices.map((svc) => {
              const Icon = svc.icon;
              return (
                <Link
                  key={svc.key}
                  href="/services"
                  className="group relative flex flex-col rounded-2xl border border-[#E3E9F2] bg-white p-7 shadow-[0_1px_2px_rgba(13,27,42,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-transparent hover:shadow-[0_24px_48px_-24px_rgba(13,27,42,0.28)]"
                >
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ background: `linear-gradient(135deg, ${svc.color}1F, ${svc.color}0A)`, boxShadow: `inset 0 0 0 1px ${svc.color}26` }}
                  >
                    <Icon size={22} style={{ color: svc.color }} aria-hidden />
                  </span>
                  <h3 className="mt-6 font-syne text-xl font-bold text-[#0D1B2A]">{t(`home.services.${svc.key}.name`)}</h3>
                  <p className="mt-2 flex-1 font-dm text-[15px] leading-relaxed text-[#5A6E84]">{t(`home.services.${svc.key}.desc`)}</p>
                  <span className="mt-6 inline-flex items-center gap-1.5 font-dm text-sm font-semibold text-[#1B3A6B]">
                    {t("home.services.more")}
                    <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                  </span>
                </Link>
              );
            })}
          </div>
          <Link href="/services" className="btn-ghost mt-6 text-sm sm:hidden">
            {t("home.services.viewAll", { n: serviceCount })}
          </Link>
        </div>
      </section>

      {/* Products teaser */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead
            tag={t("home.products.tag")}
            title={t("home.products.title")}
            link={{ href: "/products", label: t("home.products.all") }}
          />
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((p) => (
              <Link
                key={p.name}
                href="/products"
                className="group flex flex-col rounded-2xl border border-[#E3E9F2] bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-transparent hover:shadow-[0_24px_48px_-24px_rgba(13,27,42,0.28)]"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ background: `linear-gradient(135deg, ${p.color}1F, ${p.color}0A)`, boxShadow: `inset 0 0 0 1px ${p.color}26` }}
                  >
                    <p.icon size={20} style={{ color: p.color }} aria-hidden />
                  </span>
                  <span className="rounded-full bg-[#F6F8FB] px-2.5 py-1 font-dm text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5A6E84]">
                    {t(`home.products.tag.${p.tag}`)}
                  </span>
                </div>
                <h3 className="mt-6 font-syne text-lg font-bold text-[#0D1B2A]">{p.name}</h3>
                <p className="mt-1.5 flex-1 font-dm text-sm leading-relaxed text-[#5A6E84]">{t(`home.products.${p.key}`)}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 font-dm text-sm font-semibold text-[#1B3A6B]">
                  {t("home.products.more")}
                  <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
          <Link href="/products" className="btn-ghost mt-6 text-sm sm:hidden">
            {t("home.products.viewAll")}
          </Link>
        </div>
      </section>

      {/* Real client reviews, approved by staff. Nothing renders until one is. */}
      <Testimonials scope="site" locale={locale} />

      {/* FAQ: heading beside the answers; repeated as FAQPage structured data */}
      <section className="bg-[#F6F8FB] py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:px-8">
          <div>
            <Eyebrow>{t("home.faq.tag")}</Eyebrow>
            <h2 className="mt-4 font-syne text-3xl font-extrabold tracking-tight text-[#0D1B2A] sm:text-4xl">{t("seo.faq")}</h2>
            <p className="mt-4 max-w-md font-dm text-base leading-relaxed text-[#5A6E84]">{t("home.faq.intro")}</p>
            <Link href="/contact" className="mt-6 inline-flex items-center gap-1.5 font-dm text-sm font-semibold text-[#1B3A6B] hover:text-[#B8500A]">
              {t("home.faq.contact")} <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
          <FaqBlock
            bare
            title={t("seo.faq")}
            path="/"
            items={HOME_FAQ.map((n) => ({ q: t(`seo.home.faq.${n}.q`), a: t(`seo.home.faq.${n}.a`) }))}
          />
        </div>
      </section>
      <JsonLd data={webPageNode({ path: "/", name: t("home.meta.ogTitle"), description: t("home.meta.description"), about: ORG_ID, inLanguage: locale })} />

      {/* Booking CTA: a dark card with a warm glow */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[28px] bg-[#0D1B2A] px-6 py-14 text-center sm:px-12 sm:py-20">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(45% 70% at 50% 0%, rgba(244,124,32,0.28), transparent 70%), radial-gradient(40% 60% at 100% 100%, rgba(34,81,163,0.45), transparent 70%)",
              }}
            />
            <div className="relative mx-auto max-w-2xl">
              <Eyebrow light center>{t("home.cta.tag")}</Eyebrow>
              <h2 className="mt-4 font-syne text-3xl font-extrabold tracking-tight text-white sm:text-5xl">{t("home.cta.title")}</h2>
              <p className="mt-5 font-dm text-lg leading-relaxed text-white/70">{t("home.cta.body")}</p>
              <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href="/book"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F47C20] px-7 py-3.5 font-dm text-[15px] font-bold text-white shadow-[0_12px_30px_-10px_rgba(244,124,32,0.8)] transition hover:bg-[#E06A0E]"
                  data-track="cta-book-call-home"
                >
                  {t("home.cta.book")}
                </Link>
                <Link
                  href="/services"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 px-7 py-3.5 font-dm text-[15px] font-semibold text-white transition hover:border-white/60 hover:bg-white/5"
                >
                  {t("home.cta.explore")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/** Section label: small caps with a short orange rule. */
function Eyebrow({ children, light = false, center = false }: { children: React.ReactNode; light?: boolean; center?: boolean }) {
  return (
    <p className={`flex items-center gap-3 font-dm text-xs font-bold uppercase tracking-[0.2em] ${light ? "text-[#F9A96B]" : "text-[#B8500A]"} ${center ? "justify-center" : ""}`}>
      <span aria-hidden className="h-px w-8 bg-current opacity-70" />
      {children}
    </p>
  );
}

function SectionHead({ tag, title, link }: { tag: string; title: string; link?: { href: string; label: string } }) {
  return (
    <div className="flex items-end justify-between gap-6">
      <div className="max-w-2xl">
        <Eyebrow>{tag}</Eyebrow>
        <h2 className="mt-4 font-syne text-3xl font-extrabold tracking-tight text-[#0D1B2A] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">{title}</h2>
      </div>
      {link && (
        <Link
          href={link.href}
          className="group hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#D2DCE8] px-4 py-2 font-dm text-sm font-semibold text-[#1B3A6B] transition hover:border-[#1B3A6B] sm:inline-flex"
        >
          {link.label.replace(/\s*→\s*$/, "")}
          <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}
