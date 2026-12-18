"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";

// The holiday price on the AI Agent Readiness pages: a countdown to its end
// (a fixed date set in admin, the same for everyone), the regular prices it
// goes back to, and the price line with the regular price crossed out. When
// the countdown reaches zero the page reloads with the regular prices, which
// the server charges from that moment (lib/agent-ready/prices.ts).

export interface PromoInfo {
  endsAt: string;
  /** Regular prices, formatted. */
  regularReport: string | null;
  regularKit: string | null;
}

function useLeft(endsAt: string): number | null {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const end = new Date(endsAt).getTime();
    let done = false;
    const tick = () => {
      const ms = end - Date.now();
      setLeft(Math.max(0, ms));
      if (ms <= 0 && !done) {
        done = true;
        router.refresh();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt, router]);
  return left;
}

const two = (n: number) => String(n).padStart(2, "0");

/** The countdown banner: ends in DD:HH:MM:SS, then the regular prices. */
export function PromoCountdown({ promo, dark = false }: { promo: PromoInfo; dark?: boolean }) {
  const t = useT();
  const left = useLeft(promo.endsAt);
  if (left === 0) return null;
  const s = Math.floor((left ?? 0) / 1000);
  const parts: Array<[number, string]> = [
    [Math.floor(s / 86_400), t("tools.agent.promo.days")],
    [Math.floor((s % 86_400) / 3600), t("tools.agent.promo.hours")],
    [Math.floor((s % 3600) / 60), t("tools.agent.promo.minutes")],
    [s % 60, t("tools.agent.promo.seconds")],
  ];
  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 ${dark ? "border-[#F47C20]/40 bg-[#F47C20]/10 text-white" : "border-[#F47C20]/50 bg-gradient-to-r from-[#FFF4E8] to-[#FFFBF6] text-[#0D1B2A]"}`}
      data-testid="promo-countdown"
      role="timer"
      aria-live="off"
    >
      <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
        <div>
          <p className="font-dm text-sm font-bold uppercase tracking-[0.12em] text-[#C2570C]">{t("tools.agent.promo.badge")}</p>
          <p className="mt-0.5 font-syne text-lg font-extrabold">{t("tools.agent.promo.endsIn")}</p>
        </div>
        <div className="flex items-start gap-1.5 sm:gap-2" aria-label={`${t("tools.agent.promo.endsIn")} ${parts.map(([n, l]) => `${n} ${l}`).join(" ")}`}>
          {parts.map(([n, label], i) => (
            <div key={label} className="flex items-start gap-1.5 sm:gap-2">
              <div className="flex w-12 flex-col items-center sm:w-14">
                <span className={`w-full rounded-xl py-1.5 text-center font-syne text-2xl font-extrabold tabular-nums shadow-sm sm:text-3xl ${dark ? "bg-white/10" : "bg-[#0D1B2A] text-white"}`} data-unit={i}>
                  {left === null ? "--" : i === 0 ? n : two(n)}
                </span>
                <span className="mt-1 font-dm text-[10.5px] font-semibold uppercase tracking-wider opacity-70">{label}</span>
              </div>
              {i < 3 && <span className="pt-2 font-syne text-xl font-bold opacity-50" aria-hidden>:</span>}
            </div>
          ))}
        </div>
      </div>
      {(promo.regularReport || promo.regularKit) && (
        <p className="mt-3 text-center font-dm text-[13.5px] opacity-80 sm:text-left">
          {t("tools.agent.promo.after", { report: promo.regularReport ?? "–", kit: promo.regularKit ?? "–" })} <strong>{t("tools.agent.promo.urge")}</strong>
        </p>
      )}
    </div>
  );
}

/** "$77.99 → $25 · Save 68%": the regular price crossed out beside the holiday price. */
export function PromoPrice({ now, regular, nowCents, regularCents, dark = false }: { now: string; regular: string | null; nowCents?: number | null; regularCents?: number | null; dark?: boolean }) {
  const t = useT();
  const pct = nowCents && regularCents && regularCents > nowCents ? Math.round((1 - nowCents / regularCents) * 100) : null;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-1" data-testid="promo-price">
      {regular && <s className={`font-dm text-base ${dark ? "text-white/50" : "text-[#7A8FA6]"}`} aria-label={t("tools.agent.promo.regular", { price: regular })}>{regular}</s>}
      <span className={`font-syne text-3xl font-extrabold ${dark ? "text-white" : "text-[#0D1B2A]"}`}>{now}</span>
      {pct ? <span className="rounded-full bg-[#DC2626] px-2 py-0.5 font-dm text-xs font-bold text-white">{t("tools.agent.promo.save", { pct })}</span> : null}
    </span>
  );
}
