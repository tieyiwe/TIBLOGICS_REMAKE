"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Loader2, Radar, Search } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import PaidScanOffer from "@/components/agent-ready/PaidScanOffer";
import type { PaidScanOffer as Offer } from "@/lib/agent-ready/client";

// The home page's flagship: AI Agent Readiness, minimal. One fact, one fear,
// one field. The check runs on the server (/api/tools/agent-ready) and the
// visitor lands on their report, where the full story and the offers are.

export default function AgentHeroScanner({
  reportPrice,
  freeFirst = true,
  track = "cta-home-agent-ready",
  compact = false,
}: {
  reportPrice: string | null;
  freeFirst?: boolean;
  /** The click name in Analytics (where the scan was started). */
  track?: string;
  /** On phones, skip the statistic and the heading so the website field is in the first screen
   * (used where the page's own heading already asks the question). */
  compact?: boolean;
}) {
  const phoneHidden = compact ? "hidden sm:flex" : "flex";
  const phoneHiddenBlock = compact ? "hidden sm:block" : "";
  const t = useT();
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [offer, setOffer] = useState<Offer | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    const target = url.trim();
    if (busy) return;
    if (!target) {
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    setOffer(null);
    try {
      const res = await fetch("/api/tools/agent-ready", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string; code?: string; host?: string; price?: string };
      if (res.status === 402 && data.code === "paid_scan") {
        setOffer({ host: data.host ?? target, price: data.price ?? "", message: data.error ?? "", url: target });
        setBusy(false);
        return;
      }
      if (!res.ok || !data.token) throw new Error(data.error || t("home.agent.error"));
      router.push(`/tools/ai-agent-ready/r/${data.token}`);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("home.agent.error"));
      setBusy(false);
    }
  }

  return (
    <div className="relative h-full" data-testid="home-agent">
      <div className="relative flex h-full flex-col overflow-hidden rounded-3xl bg-[#0D1B2A] p-5 text-white shadow-[0_18px_50px_-20px_rgba(13,27,42,0.6)] ring-1 ring-white/10 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-dm text-[11px] font-bold uppercase tracking-[0.16em] text-[#F47C20]">
            {/* The same green "live" pulse as the website scanner beside it. */}
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-70 motion-safe:animate-ping" />
              <span className="live-pulse relative inline-flex h-2.5 w-2.5 rounded-full bg-[#22C55E] ring-2 ring-[#F47C20]" data-testid="agent-live-dot" />
            </span>
            {t("home.agent.tag")}
          </p>
          {freeFirst && <span className="rounded-full bg-[#22C55E]/15 px-2.5 py-1 font-dm text-[11px] font-bold text-[#86EFAC] ring-1 ring-[#22C55E]/30" data-testid="home-agent-free">
            {t("agentScan.free")}
          </span>}
        </div>

        <div className={`mt-3 ${phoneHidden} items-start gap-2.5 rounded-xl border border-[#F47C20]/30 bg-[#F47C20]/10 p-3`}>
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#F47C20]" aria-hidden />
          <p className="font-dm text-sm font-semibold leading-snug text-white">
            {t("home.agent.stat")} <span className="font-normal text-white/50">({t("home.agent.source")})</span>
          </p>
        </div>

        <h2 className={`mt-4 font-syne text-xl font-extrabold leading-tight sm:text-2xl ${phoneHiddenBlock}`}>{t("home.agent.title")}</h2>
        <p className={`mt-2 font-dm text-sm leading-relaxed text-white/75 ${phoneHiddenBlock}`}>{t("home.agent.body")}</p>

        <form onSubmit={run} className="mt-4 space-y-2.5" data-testid="home-agent-form">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" aria-hidden />
            <input
              type="text"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={t("home.agent.placeholder")}
              aria-label={t("home.agent.label")}
              disabled={busy}
              ref={inputRef}
              data-testid="home-agent-url"
              className="w-full rounded-xl border border-white/15 bg-white/[0.07] py-3 pl-10 pr-4 font-dm text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#F47C20] focus:ring-2 focus:ring-[#F47C20]/30"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            data-testid="home-agent-submit"
            data-track={track}
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#F47C20] px-5 py-3 font-dm text-[15px] font-bold text-white shadow-[0_10px_30px_-10px_rgba(244,124,32,0.8)] transition hover:bg-[#E06A0E] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 size={18} className="animate-spin" aria-hidden /> {t("home.agent.busy")}
              </>
            ) : (
              <>
                <Radar size={18} aria-hidden /> {t("home.agent.button")} <ArrowRight size={18} className="transition group-hover:translate-x-0.5" aria-hidden />
              </>
            )}
          </button>
        </form>
        {offer && <PaidScanOffer offer={offer} dark />}
        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-red-500/15 px-3 py-2 font-dm text-sm text-red-200" data-testid="home-agent-error">
            {error}
          </p>
        )}
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-dm text-xs text-white/55">
          {[1, 2, 3].map((n) => (
            <li key={n} className="flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-[#F47C20]" aria-hidden /> {t(`home.agent.points.${n}`)}
            </li>
          ))}
        </ul>
        <div className="flex-1" aria-hidden />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          {reportPrice && <p className="font-dm text-xs text-white/55">{t(freeFirst ? "home.agent.note" : "home.agent.notePaid", { report: reportPrice })}</p>}
          <Link href="/tools/ai-agent-ready" className="font-dm text-xs font-semibold text-[#F9A96B] hover:underline">
            {t("home.agent.more")} →
          </Link>
        </div>
      </div>
    </div>
  );
}
