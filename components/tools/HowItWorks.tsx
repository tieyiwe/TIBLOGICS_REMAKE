import type { LucideIcon } from "lucide-react";

// "How it works" on the tool pages: three steps joined by a line, with a
// light that travels along it and each step lighting up as it arrives, on a
// 6-second loop. Server-rendered (no JavaScript needed); people who prefer
// reduced motion see the three steps, still.

export interface HowStep {
  icon: LucideIcon;
  title: string;
  body: string;
}

const CSS = `
@keyframes tib-how-travel { 0% { left: 0%; opacity: 0 } 6% { opacity: 1 } 88% { opacity: 1 } 100% { left: 100%; opacity: 0 } }
@keyframes tib-how-lit {
  0%, 100% { background: #fff; color: #1B3A6B; box-shadow: 0 0 0 0 rgba(232,115,28,0) }
  8%, 30% { background: #E8731C; color: #fff; box-shadow: 0 0 0 8px rgba(232,115,28,.14) }
  45% { background: #fff; color: #1B3A6B; box-shadow: 0 0 0 0 rgba(232,115,28,0) }
}
.tib-how-dot { animation: tib-how-travel 6s cubic-bezier(.45,0,.55,1) infinite }
.tib-how-badge { animation: tib-how-lit 6s ease-in-out infinite }
@media (prefers-reduced-motion: reduce) { .tib-how-dot { display: none } .tib-how-badge { animation: none } }
`;

export default function HowItWorks({ title, steps, className = "" }: { title: string; steps: HowStep[]; className?: string }) {
  return (
    <section aria-labelledby="how-it-works" className={className} data-testid="how-it-works">
      <style>{CSS}</style>
      <h2 id="how-it-works" className="text-center font-syne text-2xl font-bold text-[#0D1B2A] sm:text-3xl">{title}</h2>
      <ol className="relative mt-8 grid gap-4 sm:grid-cols-3 sm:gap-6">
        {/* The line the light travels along (desktop: across the badges). */}
        <div aria-hidden className="pointer-events-none absolute left-[16.66%] right-[16.66%] top-[26px] hidden h-[2px] rounded-full bg-[#E3E9F2] sm:block">
          <span className="tib-how-dot absolute top-1/2 -ml-2 h-4 w-4 -translate-y-1/2 rounded-full bg-[#E8731C] shadow-[0_0_14px_4px_rgba(232,115,28,.45)]" />
        </div>
        {steps.map((s, i) => (
          <li key={s.title} className="relative flex gap-4 rounded-2xl border border-[#E3E9F2] bg-white p-5 sm:flex-col sm:items-center sm:text-center">
            <span
              className="tib-how-badge relative z-10 flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-[#E3E9F2] bg-white text-[#1B3A6B] sm:-mt-[46px]"
              style={{ animationDelay: `${i * 1.75}s` }}
            >
              <s.icon size={22} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="font-dm text-xs font-semibold uppercase tracking-wider text-[#E8731C]">{i + 1}</p>
              <h3 className="mt-0.5 font-syne text-base font-bold text-[#0D1B2A]">{s.title}</h3>
              <p className="mt-1 font-dm text-sm leading-relaxed text-[#4A5A6E]">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
