"use client";

import { Languages } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n/client";
import { ENABLED_LOCALES, LOCALE_NAMES, type Locale } from "@/lib/i18n/config";

// Before paying for a report or kit: the language it is delivered in (email
// and PDF). Shown only to visitors not using English; it starts on the
// language they browse in, and they can change it.

export function useDeliveryLanguageShown(): boolean {
  return useLocale() !== "en";
}

export default function DeliveryLanguage({ value, onChange, className = "" }: { value: Locale; onChange: (l: Locale) => void; className?: string }) {
  const t = useT();
  const shown = useDeliveryLanguageShown();
  if (!shown) return null;
  return (
    <div className={`rounded-xl border border-[#D2DCE8] bg-[#F6F8FB] p-3 ${className}`} data-testid="delivery-language">
      <label className="flex flex-wrap items-center gap-2 font-dm text-sm font-semibold text-[#0D1B2A]">
        <Languages size={16} className="text-[#2251A3]" aria-hidden />
        {t("tools.lang.label")}
        <select
          value={value}
          onChange={(e) => onChange(e.target.value as Locale)}
          className="rounded-lg border border-[#D2DCE8] bg-white px-2.5 py-1.5 font-dm text-sm text-[#0D1B2A]"
          data-testid="delivery-language-select"
        >
          {ENABLED_LOCALES.map((l) => (
            <option key={l} value={l}>
              {LOCALE_NAMES[l]}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-1 font-dm text-xs text-[#5A6E84]">{t("tools.lang.note")}</p>
    </div>
  );
}
