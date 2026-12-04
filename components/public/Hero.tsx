import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AgentHeroScanner from "./AgentHeroScanner";
import HeroScanner from "./HeroScanner";
import { formatMoney } from "@/lib/blueprint/config";
import { freeFirstScan, reportCents } from "@/lib/agent-ready/prices";
import { getLocale, getT } from "@/lib/i18n/server";
import { accent } from "./accent";

// Products built in-house, the same list the footer carries. Worded as "built
// in-house" to match what the rest of the site already says, rather than
// "trusted by", which would imply client logos we don't show. Only names with a
// real destination are links; the rest are plain text rather than dead links.
const BUILT: { name: string; href?: string }[] = [
  { name: "InStory" },
  { name: "CareFlow AI" },
  { name: "ShipFrica" },
  { name: "AI Academy" },
  { name: "RoofGuard" },
  { name: "Tibintel", href: "https://tibintel.com" },
  { name: "AI Central" },
  { name: "Blindwhisper", href: "https://blindwhisper.com" },
];

export default async function Hero() {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const report = reportCents();
  return (
    <section className="relative overflow-hidden bg-white pt-28 sm:pt-36 lg:pt-40 pb-14 sm:pb-20">
      {/* Backdrop: a warm glow top right, a cool one left, and a faint dot
          field fading out, so the white has depth without competing. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(40% 45% at 88% 8%, rgba(244,124,32,0.10), transparent 70%), radial-gradient(35% 40% at 0% 40%, rgba(34,81,163,0.08), transparent 70%), linear-gradient(180deg, #FFFFFF 0%, #FBFCFE 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(rgba(27,58,107,0.09) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          maskImage: "radial-gradient(60% 50% at 80% 15%, black, transparent 75%)",
          WebkitMaskImage: "radial-gradient(60% 50% at 80% 15%, black, transparent 75%)",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Headline left, the promise and the two buttons right; below, the two
            scanners side by side (stacked on phones, AI Agent Readiness first). */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-end lg:gap-14">
          <div className="flex flex-col gap-5">
            <p className="anim-fade-in inline-flex items-center gap-2 self-start rounded-full border border-[#E3E9F2] bg-white/90 px-3.5 py-1.5 font-dm text-xs font-semibold tracking-wide text-[#3A4A5C] shadow-[0_1px_2px_rgba(13,27,42,0.06)] backdrop-blur">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#F47C20] opacity-40 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#F47C20]" />
              </span>
              {t("home.hero.badge")}
            </p>
            <h1
              className="anim-fade-up font-syne font-extrabold tracking-tight text-[#0D1B2A] text-[2.2rem] leading-[1.08] [text-wrap:balance] sm:text-5xl lg:text-[3.3rem]"
              style={{ animationDelay: "0.08s" }}
            >
              {accent(t("home.hero.title"), (words, i) => (
                <span key={i} className="font-display italic font-semibold text-[#F47C20]">
                  {words}
                </span>
              ))}
            </h1>
          </div>

          <div className="flex flex-col gap-5 lg:pb-2">
            <p className="anim-fade-up max-w-xl font-dm text-lg leading-relaxed text-[#3A4A5C]" style={{ animationDelay: "0.16s" }}>
              {t("home.hero.subtitle")}
            </p>
            <div className="anim-fade-up flex flex-col gap-3 sm:flex-row sm:flex-wrap" style={{ animationDelay: "0.24s" }}>
              <Link href="/book" className="btn-primary justify-center" data-track="cta-book-call-hero">
                {t("home.hero.ctaBook")} <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/services" className="btn-secondary justify-center">
                {t("home.hero.ctaServices")}
              </Link>
            </div>
          </div>
        </div>

        {/* The two scanners: AI Agent Readiness (navy) and the live website
            scan (royal blue), equal height side by side from md up. */}
        <div className="anim-fade-up mt-10 grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:mt-12 lg:gap-6" style={{ animationDelay: "0.2s" }} data-testid="home-scanners">
          <AgentHeroScanner reportPrice={report ? formatMoney(report, locale) : null} freeFirst={freeFirstScan()} />
          <HeroScanner compact />
        </div>

        {/* Proof strip */}
        <div className="mt-16 sm:mt-20">
          <div className="flex items-center gap-4">
            <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-transparent to-[#E3E9F2]" />
            <p className="font-dm text-[11px] font-bold uppercase tracking-[0.22em] text-[#7A8FA6]">{t("home.hero.built")}</p>
            <span aria-hidden className="h-px flex-1 bg-gradient-to-l from-transparent to-[#E3E9F2]" />
          </div>
          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 sm:gap-x-12">
            {BUILT.map(({ name, href }) => (
              <li key={name} className="font-syne text-lg font-bold tracking-tight text-[#0D1B2A]/35 transition-colors hover:text-[#0D1B2A]/70">
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-[#0D1B2A]">
                    {name}
                  </a>
                ) : (
                  name
                )}
              </li>
            ))}
            <li className="font-dm text-sm font-medium italic text-[#7A8FA6]">{t("home.hero.builtMore")}</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
