"use client";

import { Globe } from "lucide-react";
import { usePathname } from "next/navigation";
import { ENABLED_LOCALES, LEARN_LOCALES, LEARN_PATH, LOCALE_NAMES, type Locale } from "@/lib/i18n/config";
import { useLocale, useSetLocale, useT } from "@/lib/i18n/client";

// Language picker used in the site header, footer, Learn and Toolkit.
export default function LanguageSwitcher({ tone = "light", className = "", compact = false }: { tone?: "light" | "dark"; className?: string; compact?: boolean }) {
  const locale = useLocale();
  const setLocale = useSetLocale();
  const t = useT();
  // Learning Box tracks are offered in English and French only.
  const pathname = usePathname() ?? "";
  const options: readonly Locale[] = LEARN_PATH.test(pathname) ? LEARN_LOCALES : ENABLED_LOCALES;
  // Compact (the desktop header): a small pill with the language code.
  if (compact) {
    return (
      <label className={`language-switcher relative inline-flex items-center gap-1 rounded-full border border-[#E2DCD2] bg-white/70 px-2.5 py-1.5 text-[12px] font-semibold text-[#0B1726] transition-colors hover:border-[#C9C0B2] ${className}`}>
        <Globe size={13} aria-hidden="true" className="text-[#5A6A7E]" />
        <span aria-hidden="true">{locale.toUpperCase()}</span>
        <select
          value={locale}
          onChange={(e) => setLocale(e.target.value as Locale)}
          aria-label={t("common.language")}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {options.map((l) => (
            <option key={l} value={l}>{LOCALE_NAMES[l]}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <label className={`language-switcher inline-flex items-center gap-1.5 text-xs font-semibold ${tone === "dark" ? "text-white/80" : "text-[#3A4A5C]"} ${className}`}>
      <Globe size={14} aria-hidden="true" />
      <span className="sr-only">{t("common.language")}</span>
      <select
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        aria-label={t("common.language")}
        className={`cursor-pointer rounded-md border bg-transparent py-1 pl-1.5 pr-5 text-xs font-semibold outline-none ${
          tone === "dark" ? "border-white/30 text-white [&>option]:text-[#0D1B2A]" : "border-[#D2DCE8] text-[#0D1B2A]"
        }`}
      >
        {options.map((l) => (
          <option key={l} value={l}>{LOCALE_NAMES[l]}</option>
        ))}
      </select>
    </label>
  );
}
