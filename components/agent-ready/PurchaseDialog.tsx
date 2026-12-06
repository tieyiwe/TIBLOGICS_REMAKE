"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Lock, Mail, X } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n/config";
import DeliveryLanguage from "@/components/shared/DeliveryLanguage";

// The step between "Get the fix kit / report" and Stripe: what is included,
// where it is delivered (their email), then secure payment.

export default function PurchaseDialog({
  kind,
  upgrade,
  price,
  regularPrice = null,
  host,
  rescans,
  busy,
  onClose,
  onContinue,
}: {
  kind: "report" | "kit";
  upgrade: boolean;
  price: string;
  /** The holiday price: the regular price, crossed out beside it. */
  regularPrice?: string | null;
  host: string;
  rescans: number;
  busy: boolean;
  onClose: () => void;
  onContinue: (email: string, locale: Locale) => Promise<void>;
}) {
  const t = useT();
  const [email, setEmail] = useState("");
  const uiLocale = useLocale();
  const [lang, setLang] = useState<Locale>(uiLocale);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const items = kind === "kit" ? [1, 2, 3, 4, 5] : [1, 2, 3, 4];
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError(t("tools.agent.err.email"));
      return;
    }
    setError(null);
    try {
      await onContinue(email.trim(), lang);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("tools.agent.err.failed"));
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0D1B2A]/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="buy-title" data-testid="purchase-dialog">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="relative bg-gradient-to-br from-[#0D1B2A] to-[#1B3A6B] px-6 pb-6 pt-6 text-white sm:px-8">
          <button type="button" onClick={onClose} className="absolute right-4 top-4 rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white" aria-label={t("tools.agent.dialog.close")}>
            <X size={18} aria-hidden />
          </button>
          <p className="font-dm text-[11px] font-bold uppercase tracking-[0.18em] text-[#F9A96B]">{t("tools.agent.name")} · {host}</p>
          <h2 id="buy-title" className="mt-2 font-syne text-2xl font-extrabold">
            {t(kind === "kit" ? (upgrade ? "tools.agent.dialog.kitUpgradeTitle" : "tools.agent.dialog.kitTitle") : "tools.agent.dialog.reportTitle")}
          </h2>
          <p className="mt-1 font-syne text-3xl font-extrabold text-[#F9A96B]">
            {regularPrice && <s className="mr-2 font-dm text-base font-normal text-white/50" data-testid="dialog-regular">{regularPrice}</s>}
            {price} <span className="font-dm text-sm font-normal text-white/60">{t("tools.agent.plans.oneTime")}</span>
            {regularPrice && <span className="ml-2 rounded-full bg-[#F47C20] px-2 py-0.5 align-middle font-dm text-xs font-bold text-white">{t("tools.agent.promo.badge")}</span>}
          </p>
        </div>
        <form onSubmit={submit} className="px-6 pb-6 pt-5 sm:px-8">
          <p className="font-dm text-sm font-semibold text-[#0D1B2A]">{t("tools.agent.dialog.included")}</p>
          <ul className="mt-2 space-y-2">
            {items.map((n) => (
              <li key={n} className="flex gap-2 font-dm text-sm text-[#3A4A5C]">
                <Check size={16} className="mt-0.5 shrink-0 text-[#1E9E6A]" aria-hidden /> {t(`tools.agent.dialog.${kind}${n}`, { n: rescans })}
              </li>
            ))}
          </ul>
          <label htmlFor="buy-email" className="mt-5 block font-dm text-sm font-semibold text-[#0D1B2A]">
            {t(kind === "kit" ? "tools.agent.dialog.emailKit" : "tools.agent.dialog.emailReport")}
          </label>
          <div className="relative mt-1.5">
            <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A8FA6]" aria-hidden />
            <input
              ref={input}
              id="buy-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("tools.agent.dialog.emailPlaceholder")}
              data-testid="buy-email"
              className="w-full rounded-xl border border-[#D2DCE8] py-3 pl-10 pr-4 font-dm text-[15px] text-[#0D1B2A] outline-none focus:border-[#2251A3] focus:ring-2 focus:ring-[#2251A3]/20"
            />
          </div>
          <DeliveryLanguage value={lang} onChange={setLang} className="mt-4" />
          {error && <p className="mt-2 font-dm text-sm text-red-600" role="alert">{error}</p>}
          <button type="submit" disabled={busy} data-testid="buy-continue" className="mt-5 inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#F47C20] px-5 py-3.5 font-dm text-[15px] font-bold text-white shadow-[0_10px_30px_-12px_rgba(244,124,32,0.8)] hover:bg-[#E06A0E] disabled:opacity-60">
            {busy ? <Loader2 size={17} className="animate-spin" aria-hidden /> : <Lock size={16} aria-hidden />} {t("tools.agent.dialog.continue")}
          </button>
          <p className="mt-3 text-center font-dm text-xs text-[#7A8FA6]">{t("tools.agent.dialog.secure")}</p>
        </form>
      </div>
    </div>
  );
}
