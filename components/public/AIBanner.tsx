
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { accent } from "./accent";

// Dictionary key suffixes under home.banner.pill.*
const aiPills = ["agents", "automation", "voice"] as const;
const techPills = ["web", "mobile", "security"] as const;

// This grid used to show "3× Revenue Lift", "68% Cost Reduction", "24/7" and
// "14d Deploy Time". None of them had a source — they were placeholder figures
// from when the site was first generated — and an unsourced number is worse
// than none for the buyers this page is for. The grid now shows how an
// engagement actually starts. Step 1 is what the booking system enforces
// (Project Discovery: free, 30 minutes); steps 2–4 are the process the copy to
// the left already describes.
// Text lives in home.banner.step{n}.title / .body
const steps = [1, 2, 3, 4] as const;

export default async function AIBanner() {
  const t = await getT();
  return (
    <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
      {/* ── Left: the promise ── */}
      <div className="flex flex-col gap-6">
        <p className="flex items-center gap-3 font-dm text-xs font-bold uppercase tracking-[0.2em] text-[#B8500A]">
          <span aria-hidden className="h-px w-8 bg-current opacity-70" />
          {t("home.banner.tag")}
        </p>
        <h2 className="font-syne text-3xl font-extrabold leading-[1.1] tracking-tight text-[#0D1B2A] sm:text-4xl lg:text-[2.75rem]">
          {t("home.banner.titleA")} <br className="hidden sm:block" />
          {accent(t("home.banner.titleB"), (words, i) => (
            <span key={i} className="font-display italic font-semibold text-[#F47C20]">{words}</span>
          ))}
        </h2>
        <p className="max-w-lg font-dm text-base leading-relaxed text-[#5A6E84] sm:text-[17px]">{t("home.banner.body")}</p>

        {/* Capability pills */}
        <div className="flex flex-wrap gap-2">
          {aiPills.map((pill) => (
            <span key={pill} className="rounded-full border border-[#F47C20]/30 bg-[#FFF4EA] px-3 py-1 font-dm text-xs font-semibold text-[#B8500A]">
              {t(`home.banner.pill.${pill}`)}
            </span>
          ))}
          {techPills.map((pill) => (
            <span key={pill} className="rounded-full border border-[#D2DCE8] bg-white px-3 py-1 font-dm text-xs font-semibold text-[#3A4A5C]">
              {t(`home.banner.pill.${pill}`)}
            </span>
          ))}
        </div>

        <div>
          <Link
            href="/book"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0D1B2A] px-6 py-3 font-dm text-sm font-semibold text-white transition hover:bg-[#1B3A6B]"
          >
            {t("home.banner.cta")}
          </Link>
        </div>
      </div>

      {/* ── Right: how an engagement starts ── */}
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {steps.map((n) => (
          <li
            key={n}
            className="group relative flex flex-col gap-2 overflow-hidden rounded-2xl border border-[#E3E9F2] bg-[#F9FAFC] p-6 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_20px_40px_-24px_rgba(13,27,42,0.3)]"
          >
            <span className="font-display text-4xl font-semibold italic leading-none text-[#F47C20]/80">{String(n).padStart(2, "0")}</span>
            <span className="mt-3 font-syne text-lg font-bold leading-snug text-[#0D1B2A]">{t(`home.banner.step${n}.title`)}</span>
            <span className="font-dm text-sm leading-relaxed text-[#5A6E84]">{t(`home.banner.step${n}.body`)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
