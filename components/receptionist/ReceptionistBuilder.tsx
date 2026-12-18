"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Globe, KeyRound, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n/client";
import ReceptionistChat, { type ChatContact } from "./ReceptionistChat";

// The hero form on /tools/ai-receptionist: paste a website, watch it build,
// then chat with the new assistant right here. The last build is remembered
// in this browser so a refresh does not lose the private link.

const input =
  "w-full px-3.5 py-2.5 border border-[#D2DCE8] rounded-xl text-base sm:text-sm font-dm text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20 focus:border-[#2251A3] bg-white";
const label = "font-dm text-xs font-semibold text-[#3A4A5C]";
const STORE = "tib-rcp-last";
const POLL_MS = 3000;
const GIVE_UP_MS = 6 * 60_000;

interface Built {
  publicId: string;
  managePath: string;
}
interface Status {
  status: "building" | "ready" | "failed";
  error: string | null;
  businessName: string;
  domain: string;
  greeting: string;
  contact: ChatContact;
}

function remember(b: Built | null) {
  try {
    if (b) localStorage.setItem(STORE, JSON.stringify(b));
    else localStorage.removeItem(STORE);
  } catch {
    /* private mode */
  }
}

export default function ReceptionistBuilder({ price }: { price: string }) {
  const t = useT();
  const locale = useLocale();
  const [f, setF] = useState({ url: "", businessName: "", locale: locale === "fr" ? "fr" : "en", ownerEmail: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [built, setBuilt] = useState<Built | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A build from earlier in this browser.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      const b = raw ? (JSON.parse(raw) as Built) : null;
      if (b && /^[A-Za-z0-9_-]{22}$/.test(b.publicId) && /^\/tools\/ai-receptionist\/m\/[A-Za-z0-9_-]{43}$/.test(b.managePath)) {
        setBuilt(b);
        setStartedAt(Date.now());
      }
    } catch {
      /* nothing remembered */
    }
  }, []);

  const poll = useCallback(async (b: Built) => {
    try {
      const res = await fetch(`/api/receptionist/status/${b.publicId}`, { cache: "no-store" });
      if (res.status === 404) {
        remember(null);
        setBuilt(null);
        return;
      }
      if (res.ok) {
        const s = (await res.json()) as Status;
        setStatus(s);
        if (s.status !== "building") return;
      }
    } catch {
      /* try again */
    }
    timer.current = setTimeout(() => void poll(b), POLL_MS);
  }, []);

  useEffect(() => {
    if (!built) return;
    void poll(built);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [built, poll]);

  // The progress line moves with time while building.
  useEffect(() => {
    if (status?.status !== "building" && status) return;
    if (!built) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [built, status]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/receptionist/build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.publicId) {
        setError(d.error ?? t("tools.rcp.err.network"));
        return;
      }
      const b = { publicId: d.publicId as string, managePath: d.managePath as string };
      remember(b);
      setStatus(null);
      setStartedAt(Date.now());
      setNow(Date.now());
      setBuilt(b);
    } catch {
      setError(t("tools.rcp.err.network"));
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    if (timer.current) clearTimeout(timer.current);
    remember(null);
    setBuilt(null);
    setStatus(null);
    setCopied(false);
  }

  const manageHref = built ? built.managePath : "";
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${manageHref}`);
      setCopied(true);
    } catch {
      /* the link is visible to copy by hand */
    }
  }

  // ── Building ─────────────────────────────────────────────────────────────
  if (built && (!status || status.status === "building")) {
    const elapsed = Math.max(0, (now || startedAt) - startedAt);
    const step = elapsed < 25_000 ? 0 : elapsed < 70_000 ? 1 : 2;
    const tooLong = elapsed > GIVE_UP_MS;
    return (
      <div className="rounded-2xl border border-[#D2DCE8] bg-white p-6 sm:p-8" data-testid="rcp-building" aria-live="polite">
        <div className="flex items-center gap-3">
          <Loader2 className="shrink-0 animate-spin text-[#F47C20]" size={22} aria-hidden />
          <p className="font-syne text-lg font-bold text-[#0D1B2A]">{t("tools.rcp.building.title")}</p>
        </div>
        <ol className="mt-5 space-y-3">
          {[0, 1, 2].map((i) => (
            <li key={i} className={`flex items-center gap-3 font-dm text-sm ${i <= step ? "text-[#0D1B2A]" : "text-[#9AAABB]"}`}>
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i < step ? "bg-green-600 text-white" : i === step ? "bg-[#F47C20] text-white" : "bg-[#EEF3FA] text-[#7A8FA6]"}`}>
                {i < step ? <Check size={13} aria-hidden /> : i + 1}
              </span>
              {t(`tools.rcp.building.step${i + 1}`)}
            </li>
          ))}
        </ol>
        <p className="mt-5 font-dm text-xs text-[#7A8FA6]">{tooLong ? t("tools.rcp.building.slow") : t("tools.rcp.building.note")}</p>
        <ManageLink href={manageHref} copied={copied} onCopy={copyLink} />
      </div>
    );
  }

  // ── Failed ───────────────────────────────────────────────────────────────
  if (built && status?.status === "failed") {
    const code = ["invalid", "private", "unreachable", "empty", "budget", "ai"].includes(status.error ?? "") ? status.error : "unreachable";
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-6 sm:p-8" role="alert" data-testid="rcp-failed">
        <p className="font-syne text-lg font-bold text-[#0D1B2A]">{t("tools.rcp.fail.title")}</p>
        <p className="mt-2 font-dm text-sm text-[#3A4A5C]">{t(`tools.rcp.fail.${code}`)}</p>
        <button type="button" onClick={reset} className="btn-primary mt-5">
          <RotateCcw size={16} aria-hidden /> {t("tools.rcp.fail.again")}
        </button>
      </div>
    );
  }

  // ── Ready: try it ────────────────────────────────────────────────────────
  if (built && status?.status === "ready") {
    return (
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]" data-testid="rcp-ready">
        <div className="min-w-0">
          <p className="mb-3 flex items-center gap-2 font-dm text-sm font-semibold text-green-700">
            <Sparkles size={16} aria-hidden /> {t("tools.rcp.ready.title", { name: status.businessName })}
          </p>
          <ReceptionistChat publicId={built.publicId} surface="demo" businessName={status.businessName} greeting={status.greeting} contact={status.contact} />
        </div>
        <aside className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-[#D2DCE8] bg-white p-5">
            <p className="font-syne text-base font-bold text-[#0D1B2A]">{t("tools.rcp.ready.tryTitle")}</p>
            <p className="mt-1 font-dm text-sm text-[#3A4A5C]">{t("tools.rcp.ready.tryBody")}</p>
          </div>
          <div className="rounded-2xl border border-[#F4C7A1] bg-[#FFF7F0] p-5">
            <p className="font-syne text-base font-bold text-[#0D1B2A]">{t("tools.rcp.ready.liveTitle")}</p>
            <p className="mt-1 font-dm text-sm text-[#3A4A5C]">{t("tools.rcp.ready.liveBody", { price })}</p>
            <Link href={manageHref} className="btn-primary mt-4 w-full justify-center">
              {t("tools.rcp.ready.manage")} <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <ManageLink href={manageHref} copied={copied} onCopy={copyLink} />
          <button type="button" onClick={reset} className="btn-ghost text-sm">
            <RotateCcw size={14} aria-hidden /> {t("tools.rcp.ready.another")}
          </button>
        </aside>
      </div>
    );
  }

  // ── The form ─────────────────────────────────────────────────────────────
  return (
    <form onSubmit={submit} className="rounded-2xl border border-[#D2DCE8] bg-white p-5 sm:p-6" data-testid="rcp-form">
      <label className="block">
        <span className={label}>{t("tools.rcp.form.url")}</span>
        <div className="relative mt-1">
          <Globe size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7A8FA6]" aria-hidden />
          <input
            className={`${input} pl-9`}
            required
            inputMode="url"
            autoComplete="url"
            maxLength={500}
            value={f.url}
            onChange={(e) => setF({ ...f, url: e.target.value })}
            placeholder={t("tools.rcp.form.urlPh")}
          />
        </div>
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
        <label className="block min-w-0">
          <span className={label}>{t("tools.rcp.form.name")}</span>
          <input className={`${input} mt-1`} maxLength={120} value={f.businessName} onChange={(e) => setF({ ...f, businessName: e.target.value })} placeholder={t("tools.rcp.form.optional")} />
        </label>
        <label className="block min-w-0">
          <span className={label}>{t("tools.rcp.form.language")}</span>
          <select className={`${input} mt-1`} value={f.locale} onChange={(e) => setF({ ...f, locale: e.target.value === "fr" ? "fr" : "en" })}>
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </label>
      </div>
      <label className="mt-4 block">
        <span className={label}>{t("tools.rcp.form.email")}</span>
        <input className={`${input} mt-1`} type="email" maxLength={200} autoComplete="email" value={f.ownerEmail} onChange={(e) => setF({ ...f, ownerEmail: e.target.value })} placeholder={t("tools.rcp.form.optional")} />
        <span className="mt-1 block font-dm text-xs text-[#7A8FA6]">{t("tools.rcp.form.emailHint")}</span>
      </label>
      {error && <p className="mt-4 font-dm text-sm text-red-700" role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary mt-5 w-full justify-center disabled:opacity-60 sm:w-auto">
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Sparkles size={16} aria-hidden />} {t("tools.rcp.form.submit")}
      </button>
      <p className="mt-3 font-dm text-xs text-[#7A8FA6]">{t("tools.rcp.form.note")}</p>
    </form>
  );
}

function ManageLink({ href, copied, onCopy }: { href: string; copied: boolean; onCopy: () => void }) {
  const t = useT();
  return (
    <div className="mt-5 rounded-xl border border-[#D2DCE8] bg-[#F7F9FC] p-4">
      <p className="flex items-center gap-2 font-dm text-sm font-semibold text-[#0D1B2A]">
        <KeyRound size={15} className="shrink-0 text-[#B8500A]" aria-hidden /> {t("tools.rcp.manageLink.title")}
      </p>
      <p className="mt-1 font-dm text-xs text-[#3A4A5C]">{t("tools.rcp.manageLink.body")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={href} className="btn-secondary text-sm">
          {t("tools.rcp.manageLink.open")}
        </Link>
        <button type="button" onClick={onCopy} className="btn-ghost text-sm">
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {copied ? t("tools.rcp.copied") : t("tools.rcp.manageLink.copy")}
        </button>
      </div>
    </div>
  );
}
