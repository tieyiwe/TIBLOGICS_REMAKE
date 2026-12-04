"use client";

import { useState } from "react";
import { Loader2, RefreshCw, Clock } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { startPaidScan, type PaidScanOffer as Offer } from "@/lib/agent-ready/client";

// "You've used the free scan of this site": a new scan, paid, or nothing.
export default function PaidScanOffer({ offer, dark = false }: { offer: Offer; dark?: boolean }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      await startPaidScan(offer.url, t("agentScan.failed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("agentScan.failed"));
      setBusy(false);
    }
  }
  return (
    <div
      className={`mx-auto mt-6 max-w-2xl rounded-2xl border p-5 text-left ${dark ? "border-white/15 bg-white/[0.06] text-white" : "border-[#F47C20]/40 bg-[#FFF8F1] text-[#0D1B2A]"}`}
      data-testid="paid-scan-offer"
      role="status"
    >
      <p className="flex items-center gap-2 font-syne text-base font-bold">
        <Clock size={17} className="text-[#F47C20]" aria-hidden /> {offer.message}
      </p>
      <p className={`mt-1.5 font-dm text-sm ${dark ? "text-white/75" : "text-[#3A4A5C]"}`}>{t("agentScan.paid.body", { price: offer.price })}</p>
      <button
        type="button"
        onClick={go}
        disabled={busy}
        data-testid="paid-scan-buy"
        className="mt-4 inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#F47C20] px-5 py-3 font-dm text-sm font-bold text-white hover:bg-[#E06A0E] disabled:opacity-60 sm:w-auto"
      >
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <RefreshCw size={16} aria-hidden />} {t("agentScan.paid.button", { price: offer.price })}
      </button>
      {error && <p className="mt-2 font-dm text-sm text-red-600" role="alert">{error}</p>}
    </div>
  );
}
