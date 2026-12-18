"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { useFocusTrap } from "@/lib/a11y/useFocusTrap";
import ScanLauncher from "./ScanLauncher";

/** Opens the scan window from anywhere: a button, a link, the phone menu. */
export function openScan() {
  window.dispatchEvent(new CustomEvent("scan:open"));
}

/**
 * The scan window. It opens only when the visitor asks (the header's "Scan
 * your site", the phone menu, any element calling openScan()), never by itself.
 */
export default function ScanDialog() {
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, open);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("scan:open", onOpen);
    return () => window.removeEventListener("scan:open", onOpen);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // The address field, ready to type.
    const focus = setTimeout(() => ref.current?.querySelector<HTMLInputElement>("input")?.focus(), 60);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      clearTimeout(focus);
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="anim-fade-in absolute inset-0 bg-[#0B1726]/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="scan-dialog-title"
        data-testid="scan-dialog"
        className="anim-fade-up relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[1.75rem] border border-[#E7E0D5] bg-[#FBFAF7] p-5 shadow-[0_40px_100px_-30px_rgba(11,23,38,0.55)] sm:max-w-lg sm:rounded-[1.75rem] sm:p-7"
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("site.scan.close")}
          className="absolute right-3 top-3 rounded-full p-2 text-[#5A6A7E] transition-colors hover:bg-[#F1ECE4] hover:text-[#0B1726]"
        >
          <X size={18} />
        </button>
        <p className="section-tag">{t("site.scan.kicker")}</p>
        <h2 id="scan-dialog-title" className="mt-2 pr-8 font-syne text-[1.6rem] font-semibold leading-tight tracking-[-0.01em] text-[#0B1726] sm:text-[1.85rem]">
          {t("site.scan.title")}
        </h2>
        <p className="mt-2 font-dm text-[14.5px] leading-relaxed text-[#4A5A6E]">{t("site.scan.body")}</p>
        <div className="mt-5">
          <ScanLauncher variant="dialog" onGo={() => setOpen(false)} />
        </div>
        <p className="mt-5 border-t border-[#E7E0D5] pt-4 text-center font-dm text-[13px] text-[#5A6A7E]">
          <Link href="/tools" onClick={() => setOpen(false)} className="font-semibold text-[#0B1726] underline-offset-4 hover:underline">
            {t("site.scan.allTools")}
          </Link>
        </p>
      </div>
    </div>
  );
}
