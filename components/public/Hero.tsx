import Link from "next/link";
import { ArrowRight, Check, FileText, Eye, KeyRound, LifeBuoy, Radar } from "lucide-react";
import ScanLauncher from "./ScanLauncher";
import { getT } from "@/lib/i18n/server";
import { accent } from "./accent";

// Products built in-house, the same list the footer carries. Worded as "built
// in-house" rather than "trusted by", which would imply client logos we don't
// show. Only names with a real destination are links.
const BUILT: { name: string; href?: string }[] = [
  { name: "InStory" },
  { name: "CareFlow AI" },
  { name: "ShipFrica" },
  { name: "ARFA Academy", href: "/learning-box" },
  { name: "RoofGuard" },
  { name: "Tibintel", href: "https://tibintel.com" },
  { name: "AI Central" },
  { name: "Blindwhisper", href: "https://blindwhisper.com" },
  { name: "Goal Tester", href: "https://goaltester.com" },
];

const PROMISES = [
  { n: 1, Icon: FileText },
  { n: 2, Icon: Eye },
  { n: 3, Icon: KeyRound },
  { n: 4, Icon: LifeBuoy },
];

/** The home hero: one promise, one main action, and four commitments that are true of every project. */
export default async function Hero() {
  const t = await getT();
  return (
    <section className="relative overflow-hidden pt-28 pb-16 sm:pt-36 sm:pb-24" data-testid="home-hero">
      {/* Backdrop: warm ivory with a soft glow and a faint grid, quiet but deep. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(42% 48% at 92% 4%, rgba(232,115,28,0.10), transparent 70%), radial-gradient(38% 46% at 0% 30%, rgba(34,81,163,0.07), transparent 70%), linear-gradient(180deg, #FBFAF7 0%, #F6F2EC 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.5]"
        style={{
          backgroundImage: "linear-gradient(rgba(11,23,38,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(11,23,38,0.045) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(55% 60% at 75% 20%, black, transparent 75%)",
          WebkitMaskImage: "radial-gradient(55% 60% at 75% 20%, black, transparent 75%)",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:gap-16">
          <div>
            <p className="anim-fade-in inline-flex items-center gap-2 rounded-full border border-[#E2DBD0] bg-white/80 px-3.5 py-1.5 font-dm text-[12px] font-semibold tracking-wide text-[#3A4A5C] shadow-[0_1px_2px_rgba(11,23,38,0.05)] backdrop-blur">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#E8731C] opacity-40 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#E8731C]" />
              </span>
              {t("home.p.badge")}
            </p>
            <h1
              className="anim-fade-up mt-6 font-syne text-[2.55rem] font-semibold leading-[1.05] tracking-[-0.02em] text-[#0B1726] [text-wrap:balance] sm:text-[3.6rem] lg:text-[4.1rem]"
              style={{ animationDelay: "0.06s" }}
            >
              {accent(t("home.p.title"), (words, i) => (
                <span key={i} className="font-display italic font-semibold text-[#C2611A]">
                  {words}
                </span>
              ))}
            </h1>
            <p className="anim-fade-up mt-6 max-w-xl font-dm text-[17px] leading-relaxed text-[#43546A] sm:text-lg" style={{ animationDelay: "0.12s" }}>
              {t("home.p.lead")}
            </p>
            {/* The scanners, in the first screen: type a site, scan now. */}
            <div className="anim-fade-up mt-8 max-w-xl" style={{ animationDelay: "0.16s" }} data-testid="home-hero-scan">
              <p className="mb-2.5 inline-flex items-center gap-2 font-dm text-[13px] font-semibold text-[#0B1726]">
                <Radar size={15} className="text-[#C2611A]" aria-hidden /> {t("site.scan.heroKicker")}
              </p>
              <ScanLauncher variant="hero" />
            </div>
            <div className="anim-fade-up mt-6 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "0.18s" }}>
              <Link href="/book" className="btn-primary justify-center text-[15px]" data-track="cta-book-call-hero">
                {t("home.p.ctaBook")} <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/services" className="btn-secondary justify-center text-[15px]">
                {t("home.p.ctaServices")}
              </Link>
            </div>
            <ul className="anim-fade-up mt-6 flex flex-wrap gap-x-5 gap-y-2" style={{ animationDelay: "0.22s" }}>
              {[1, 2, 3].map((n) => (
                <li key={n} className="inline-flex items-center gap-1.5 font-dm text-[13.5px] text-[#4A5A6E]">
                  <Check size={15} className="text-[#2E7D5B]" aria-hidden /> {t(`home.p.reassure.${n}`)}
                </li>
              ))}
            </ul>
          </div>

          {/* What every client can count on: true of every project, no invented numbers. */}
          <div className="anim-fade-up relative" style={{ animationDelay: "0.2s" }}>
            <div aria-hidden className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-white/60 to-transparent blur-2xl" />
            <div className="relative rounded-[1.75rem] border border-[#E7E0D5] bg-white/90 p-6 shadow-[0_40px_80px_-40px_rgba(11,23,38,0.35)] backdrop-blur sm:p-8" data-testid="home-promises">
              <p className="section-tag">{t("home.p.promise.kicker")}</p>
              <ul className="mt-6 space-y-5">
                {PROMISES.map(({ n, Icon }) => (
                  <li key={n} className="flex gap-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#EFE7DB] bg-[#FBF7F1] text-[#C2611A]">
                      <Icon size={18} aria-hidden />
                    </span>
                    <span>
                      <span className="block font-dm text-[15px] font-semibold text-[#0B1726]">{t(`home.p.promise.${n}.title`)}</span>
                      <span className="mt-0.5 block font-dm text-[14px] leading-relaxed text-[#5A6A7E]">{t(`home.p.promise.${n}.body`)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Proof: products we designed, built and run */}
        <div className="mt-20 sm:mt-24">
          <p className="text-center font-dm text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7E8DA0]">{t("home.p.built")}</p>
          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4 sm:gap-x-14">
            {BUILT.map(({ name, href }) => (
              <li key={name} className="font-syne text-[19px] font-semibold tracking-tight text-[#0B1726]/45">
                {href ? (
                  <a href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="transition-colors hover:text-[#0B1726]">
                    {name}
                  </a>
                ) : (
                  name
                )}
              </li>
            ))}
            <li>
              <Link href="/products" className="group inline-flex items-center gap-1.5 font-display text-[20px] font-semibold italic text-[#C2611A] transition-colors hover:text-[#A9520F]" data-testid="home-built-more">
                {t("home.p.builtMore")} <ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
