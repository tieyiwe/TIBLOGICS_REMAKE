import Link from "next/link";
import { ArrowRight, Award, BookOpen, Compass } from "lucide-react";

// A new learner's first screen (/learn, before their first lesson): three
// clear steps and one main action, instead of a wall of empty stats.
export default function StartHereCard({
  t,
  firstTrack,
}: {
  t: (key: string, vars?: Record<string, string | number>) => string;
  firstTrack: { slug: string; title: string } | null;
}) {
  const steps = [
    { Icon: Compass, n: 1 },
    { Icon: BookOpen, n: 2 },
    { Icon: Award, n: 3 },
  ];
  return (
    <section className="relative overflow-hidden rounded-[1.75rem] bg-[#0B1726] p-6 text-white sm:p-9" data-testid="start-here">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-[#E8731C]/25 blur-3xl" />
      <p className="relative text-[11.5px] font-bold uppercase tracking-[0.2em] text-[#F9A96B]">{t("arfa.p.start.kicker")}</p>
      <h2 className="relative mt-2 font-syne text-[1.6rem] font-semibold leading-tight tracking-[-0.01em] sm:text-[2rem]">{t("arfa.p.start.title")}</h2>
      <ol className="relative mt-7 grid gap-4 sm:grid-cols-3">
        {steps.map(({ Icon, n }) => (
          <li key={n} className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#F9A96B]">
                <Icon size={17} aria-hidden />
              </span>
              <span className="font-dm text-[12px] font-semibold uppercase tracking-[0.14em] text-white/50">0{n}</span>
            </span>
            <p className="mt-4 text-[15.5px] font-semibold">{t(`arfa.p.start.${n}.title`)}</p>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/65">{t(`arfa.p.start.${n}.body`)}</p>
          </li>
        ))}
      </ol>
      <div className="relative mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
        {firstTrack ? (
          <Link
            href={`/learn/track/${firstTrack.slug}`}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#E8731C] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#D2651A]"
            data-testid="start-here-first"
          >
            {t("arfa.p.start.ctaFirst", { track: firstTrack.title })} <ArrowRight size={16} aria-hidden />
          </Link>
        ) : null}
        <Link
          href="/learn/tracks"
          className={
            firstTrack
              ? "inline-flex items-center justify-center rounded-full border border-white/25 px-6 py-3 text-[15px] font-semibold text-white hover:bg-white/10"
              : "inline-flex items-center justify-center gap-2 rounded-full bg-[#E8731C] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#D2651A]"
          }
        >
          {t(firstTrack ? "arfa.p.start.ctaLevel" : "arfa.p.start.ctaBrowse")}
        </Link>
      </div>
    </section>
  );
}
