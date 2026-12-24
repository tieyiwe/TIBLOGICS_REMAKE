"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BellRing, X } from "lucide-react";
import { useAdminApp } from "./AdminApp";

// On "Today": until this device has alerts on, one quiet card offering the
// app and alerts. Dismissible for a week.
const KEY = "tib.admin.appPromoHidden";

export function AppPromoCard() {
  const { push, installed } = useAdminApp();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      const until = Number(localStorage.getItem(KEY) || 0);
      setHidden(until > Date.now());
    } catch {
      setHidden(false);
    }
  }, []);
  if (hidden || push === "on" || push === "loading" || push === "unsupported") return null;
  return (
    <div
      className="relative flex flex-col gap-4 overflow-hidden rounded-[var(--a-radius-card)] bg-[var(--a-ink)] p-5 text-white shadow-[var(--a-shadow-raise)] sm:flex-row sm:items-center sm:p-6"
      data-testid="app-promo"
    >
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-[#E8731C]/30 blur-3xl" />
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#F9A96B]">
        <BellRing size={20} aria-hidden />
      </span>
      <div className="relative min-w-0 flex-1">
        <p className="font-dm text-[15px] font-semibold">Get every booking and request the moment it lands</p>
        <p className="mt-0.5 font-dm text-[13.5px] text-white/70">
          {installed ? "Turn on alerts for this device." : "Install the admin app on your phone and computer, then turn on alerts."} It takes a minute.
        </p>
      </div>
      <Link
        href="/admin_pro/alerts"
        className="relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 font-dm text-[13.5px] font-semibold text-[var(--a-ink)] transition-colors hover:bg-[#FFF6EE]"
      >
        Set it up <ArrowRight size={15} aria-hidden />
      </Link>
      <button
        type="button"
        aria-label="Hide for a week"
        title="Hide for a week"
        onClick={() => {
          setHidden(true);
          try {
            localStorage.setItem(KEY, String(Date.now() + 7 * 86_400_000));
          } catch {}
        }}
        className="absolute right-2 top-2 rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white sm:static sm:self-start"
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  );
}
