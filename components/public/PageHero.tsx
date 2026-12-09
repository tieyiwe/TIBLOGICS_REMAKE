import type { ReactNode } from "react";
import { accent } from "./accent";

/**
 * The top of every public page (2026-12 premium system): warm ivory, a small
 * label with an orange rule, a serif title (words in <em>…</em> are set in the
 * italic accent), a lead, actions, and an optional panel on the right.
 * Pass `dark` for the few pages that open on ink (the academy, the store).
 */
export default function PageHero({
  kicker,
  title,
  lead,
  actions,
  aside,
  dark = false,
  center = false,
  children,
  testid,
}: {
  kicker?: string;
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
  aside?: ReactNode;
  dark?: boolean;
  center?: boolean;
  children?: ReactNode;
  testid?: string;
}) {
  return (
    <section className={`relative overflow-hidden pt-28 pb-14 sm:pt-36 sm:pb-20 ${dark ? "bg-[#0B1726] text-white" : ""}`} data-testid={testid ?? "page-hero"}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: dark
            ? "radial-gradient(45% 60% at 90% 0%, rgba(232,115,28,0.14), transparent 70%), radial-gradient(40% 55% at 0% 100%, rgba(34,81,163,0.25), transparent 70%)"
            : "radial-gradient(42% 52% at 92% 0%, rgba(232,115,28,0.09), transparent 70%), radial-gradient(36% 46% at 0% 40%, rgba(34,81,163,0.06), transparent 70%), linear-gradient(180deg, #FBFAF7 0%, #F6F2EC 100%)",
        }}
      />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className={aside ? "grid grid-cols-1 gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-center lg:gap-16" : center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
          <div>
            {kicker && <p className={`section-tag ${center ? "justify-center" : ""} ${dark ? "!text-[#F4A261]" : ""}`}>{kicker}</p>}
            <h1 className={`mt-5 font-syne text-[2.35rem] font-semibold leading-[1.07] tracking-[-0.02em] [text-wrap:balance] sm:text-[3.2rem] lg:text-[3.6rem] ${dark ? "text-white" : "text-[#0B1726]"}`}>
              {accent(title, (words, i) => (
                <span key={i} className={`font-display italic font-semibold ${dark ? "text-[#F4A261]" : "text-[#C2611A]"}`}>
                  {words}
                </span>
              ))}
            </h1>
            {lead && <div className={`mt-5 max-w-2xl font-dm text-[17px] leading-relaxed ${center ? "mx-auto" : ""} ${dark ? "text-[#C3CDD9]" : "text-[#43546A]"}`}>{lead}</div>}
            {actions && <div className={`mt-8 flex flex-col gap-3 sm:flex-row ${center ? "justify-center" : ""}`}>{actions}</div>}
            {children}
          </div>
          {aside && <div>{aside}</div>}
        </div>
      </div>
    </section>
  );
}
