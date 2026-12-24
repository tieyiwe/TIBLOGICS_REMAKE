"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, FileText, Globe, Loader2, Lock, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n/client";
import ReceptionistChat, { type ChatContact } from "./ReceptionistChat";
import LearnedPanel, { type LearnedKnowledge } from "./LearnedPanel";

// The top of /tools/ai-receptionist. Before a build: the page's introduction
// (`intro`, from the server) beside the form. From then on the whole width is
// the assistant's: watch it read the site, then chat with it, with one clear
// way to put it live. The last build is remembered in this browser so a
// refresh does not lose the private link.

const input =
  "w-full px-3.5 py-2.5 border border-[#D2DCE8] rounded-xl text-base sm:text-sm font-dm text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20 focus:border-[#2251A3] bg-white";
const label = "font-dm text-xs font-semibold text-[#3A4A5C]";
const STORE = "tib-rcp-last";
const POLL_MS = 2500;
const GIVE_UP_MS = 6 * 60_000;

interface Built {
  publicId: string;
  managePath: string;
}
interface Status {
  status: "building" | "ready" | "failed";
  error: string | null;
  businessName: string;
  assistantName: string;
  domain: string;
  greeting: string;
  contact: ChatContact;
  color: string;
  suggestions: string[];
  pages: string[];
  knowledge: LearnedKnowledge | null;
  learned: { services: number; answers: number; hours: boolean; location: boolean; contact: boolean; booking: boolean } | null;
}

function remember(b: Built | null) {
  try {
    if (b) localStorage.setItem(STORE, JSON.stringify(b));
    else localStorage.removeItem(STORE);
  } catch {
    /* private mode */
  }
}

export default function ReceptionistBuilder({ price, intro }: { price: string; intro: React.ReactNode }) {
  const t = useT();
  const locale = useLocale();
  const [f, setF] = useState({ url: "", businessName: "", assistantName: "", locale: locale === "fr" ? "fr" : "en", ownerEmail: "" });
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
      window.scrollTo({ top: 0, behavior: "smooth" });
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
    // Real progress: the pages arrive once the site has been read.
    const pages = status?.pages ?? [];
    const read = pages.length > 0;
    const step = read ? (elapsed > 75_000 ? 2 : 1) : 0;
    const percent = read ? Math.min(94, 45 + elapsed / 2400) : Math.min(42, 6 + elapsed / 900);
    const tooLong = elapsed > GIVE_UP_MS;
    return (
      <Panel testId="rcp-building">
        <div className="grid min-w-0 gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14 lg:p-12">
          <div className="min-w-0" aria-live="polite">
            <span className="section-tag">{status?.domain ?? t("tools.rcp.name")}</span>
            <h1 className="mt-3 font-syne text-3xl font-bold leading-tight text-[#0D1B2A] sm:text-4xl">{t("tools.rcp.building.title")}</h1>
            <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-[#E8EDF4]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-label={t("tools.rcp.building.title")}>
              <div className="h-full rounded-full bg-[#E8731C] transition-[width] duration-1000 ease-linear" style={{ width: `${percent}%` }} />
            </div>
            <ol className="mt-7 space-y-4">
              {[0, 1, 2].map((i) => (
                <li key={i} className={`flex items-center gap-3.5 font-dm text-[15px] ${i <= step ? "text-[#0D1B2A]" : "text-[#7A8FA6]"} ${i === step ? "font-semibold" : ""}`}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i < step ? "bg-[#0E7C66] text-white" : i === step ? "bg-[#0B1726] text-white" : "bg-[#EEF2F7] text-[#5A6E84]"}`}>
                    {i < step ? <Check size={15} aria-hidden /> : i === step ? <Loader2 size={15} className="animate-spin" aria-hidden /> : i + 1}
                  </span>
                  {i === 0 && read ? t("tools.rcp.building.read", { n: pages.length }) : t(`tools.rcp.building.step${i + 1}`)}
                </li>
              ))}
            </ol>
            <p className="mt-7 font-dm text-sm text-[#5A6E84]">{tooLong ? t("tools.rcp.building.slow") : t("tools.rcp.building.note")}</p>
            <PrivateLink copied={copied} onCopy={copyLink} className="mt-6" />
          </div>
          {/* What is being read, as it is read. */}
          <div className="min-w-0 rounded-[20px] border border-[#E3E9F2] bg-[#F6F8FB] p-5 sm:p-6" aria-hidden={!read}>
            <div className="flex items-center gap-2 border-b border-[#E3E9F2] pb-4">
              <span className="flex gap-1.5">{["#E7C1B4", "#EBD9A9", "#B9D8C6"].map((c) => <span key={c} className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />)}</span>
              <span className="ml-2 min-w-0 flex-1 truncate rounded-full bg-white px-4 py-1.5 font-dm text-xs text-[#5A6E84]">{status?.domain ?? "…"}</span>
            </div>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {(read ? pages.slice(0, 10) : Array.from({ length: 8 }, () => null)).map((p, i) =>
                p === null ? (
                  <li key={i} className="h-10 animate-pulse rounded-xl bg-white motion-reduce:animate-none" style={{ animationDelay: `${i * 120}ms` }} />
                ) : (
                  <li key={i} className="flex min-w-0 items-center gap-2 rounded-xl bg-white px-3 py-2.5 font-dm text-xs font-medium text-[#3A4A5C]">
                    <FileText size={14} className="shrink-0 text-[#0E7C66]" aria-hidden />
                    <span className="truncate">{p === "/" ? t("tools.rcp.building.home") : decodePath(p)}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </Panel>
    );
  }

  // ── Failed ───────────────────────────────────────────────────────────────
  if (built && status?.status === "failed") {
    const code = ["invalid", "private", "unreachable", "empty", "budget", "ai"].includes(status.error ?? "") ? status.error : "unreachable";
    return (
      <Panel testId="rcp-failed">
        <div className="max-w-2xl p-6 sm:p-10 lg:p-12" role="alert">
          <span className="section-tag">{status.domain}</span>
          <h1 className="mt-3 font-syne text-3xl font-bold leading-tight text-[#0D1B2A]">{t("tools.rcp.fail.title")}</h1>
          <p className="mt-3 font-dm text-base leading-relaxed text-[#3A4A5C]">{t(`tools.rcp.fail.${code}`)}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button type="button" onClick={reset} className="btn-primary">
              <RotateCcw size={16} aria-hidden /> {t("tools.rcp.fail.again")}
            </button>
            <Link href="/contact?topic=receptionist" className="btn-secondary">{t("tools.rcp.fail.help")}</Link>
          </div>
        </div>
      </Panel>
    );
  }

  // ── Ready: try it ────────────────────────────────────────────────────────
  if (built && status?.status === "ready") {
    const l = status.learned;
    const learned = l
      ? ([
          status.pages.length > 0 && t("tools.rcp.learned.pages", { n: status.pages.length }),
          l.services > 0 && t("tools.rcp.learned.services", { n: l.services }),
          l.answers > 0 && t("tools.rcp.learned.answers", { n: l.answers }),
          l.hours && t("tools.rcp.learned.hours"),
          l.contact && t("tools.rcp.learned.contact"),
          l.booking && t("tools.rcp.learned.booking"),
        ].filter(Boolean) as string[])
      : [];
    return (
      <div className="min-w-0" data-testid="rcp-ready">
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full bg-[#E4F4EE] px-3.5 py-1.5 font-dm text-xs font-semibold text-[#0B5D4D]">
              <span className="h-2 w-2 rounded-full bg-[#22A06B]" aria-hidden /> {t("tools.rcp.ready.badge")}
            </p>
            <h1 className="mt-4 break-words font-syne text-3xl font-bold leading-tight text-[#0D1B2A] sm:text-4xl lg:text-[44px]">{status.assistantName ? t("tools.rcp.ready.titleNamed", { assistant: status.assistantName, name: status.businessName }) : t("tools.rcp.ready.title", { name: status.businessName })}</h1>
            <p className="mt-2 max-w-2xl font-dm text-base text-[#3A4A5C]">{t("tools.rcp.ready.tryBody")}</p>
          </div>
          <button type="button" onClick={reset} className="btn-ghost shrink-0 self-start text-sm sm:self-end">
            <RotateCcw size={14} aria-hidden /> {t("tools.rcp.ready.another")}
          </button>
        </div>

        <div className="mt-8 grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <ReceptionistChat
            publicId={built.publicId}
            surface="demo"
            businessName={status.businessName}
            assistantName={status.assistantName}
            greeting={status.greeting}
            contact={status.contact}
            site={status.domain}
            color={status.color}
            suggestions={status.suggestions}
          />

          <aside className="min-w-0 overflow-hidden rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(13,27,42,0.07),0_30px_70px_-30px_rgba(13,27,42,0.38)] lg:sticky lg:top-28">
            <div className="bg-[#0B1726] p-6 text-white sm:p-7">
              <h2 className="font-syne text-2xl font-bold leading-snug">{t("tools.rcp.ready.liveTitle", { domain: status.domain })}</h2>
              <p className="mt-3 flex items-baseline gap-1.5">
                <span className="font-syne text-4xl font-bold">{price}</span>
                <span className="font-dm text-sm text-white/70">{t("tools.rcp.price.perMonth")}</span>
              </p>
              <ul className="mt-5 space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <li key={n} className="flex gap-2.5 font-dm text-sm leading-snug text-white/85">
                    <Check size={16} className="mt-0.5 shrink-0 text-[#F0A366]" aria-hidden /> {t(`tools.rcp.ready.live${n}`)}
                  </li>
                ))}
              </ul>
              <Link href={manageHref} className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-dm text-[15px] font-semibold text-[#0B1726] transition hover:bg-[#F3EEE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8731C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1726]" data-testid="rcp-to-manage">
                {t("tools.rcp.ready.manage")} <ArrowRight size={17} aria-hidden />
              </Link>
              <p className="mt-3 flex items-center justify-center gap-1.5 font-dm text-xs text-white/60">
                <ShieldCheck size={13} aria-hidden /> {t("tools.rcp.ready.reassure")}
              </p>
            </div>
            <div className="p-6 sm:p-7">
              {learned.length > 0 && (
                <>
                  <h3 className="font-dm text-xs font-semibold uppercase tracking-[0.14em] text-[#5A6E84]">{t("tools.rcp.learned.title")}</h3>
                  <ul className="mt-3 flex flex-wrap gap-2" data-testid="rcp-learned">
                    {learned.map((x) => (
                      <li key={x} className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F5F9] px-3 py-1.5 font-dm text-xs font-medium text-[#0D1B2A]">
                        <Check size={12} className="text-[#0E7C66]" aria-hidden /> {x}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <PrivateLink copied={copied} onCopy={copyLink} className={learned.length ? "mt-6 border-t border-[#E8EDF4] pt-6" : ""} plain />
            </div>
          </aside>
        </div>

        {status.knowledge && <LearnedPanel k={status.knowledge} domain={status.domain} pages={status.pages.length} editHref={`${manageHref}#knows`} />}
      </div>
    );
  }

  // ── The form ─────────────────────────────────────────────────────────────
  return (
    <div className="grid min-w-0 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
    {intro}
    <form onSubmit={submit} className="min-w-0 rounded-[22px] bg-white p-6 shadow-[0_0_0_1px_rgba(13,27,42,0.07),0_30px_70px_-30px_rgba(13,27,42,0.32)] sm:p-8" data-testid="rcp-form">
      <h2 className="mb-5 font-syne text-xl font-bold text-[#0D1B2A]">{t("tools.rcp.form.title")}</h2>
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
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className={label}>{t("tools.rcp.form.name")}</span>
          <input className={`${input} mt-1`} maxLength={120} value={f.businessName} onChange={(e) => setF({ ...f, businessName: e.target.value })} placeholder={t("tools.rcp.form.optional")} />
        </label>
        <label className="block min-w-0">
          <span className={label}>{t("tools.rcp.form.assistant")}</span>
          <input className={`${input} mt-1`} maxLength={40} value={f.assistantName} onChange={(e) => setF({ ...f, assistantName: e.target.value })} placeholder={t("tools.rcp.form.assistantPh")} data-testid="rcp-form-assistant" />
        </label>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
        <label className="block min-w-0">
          <span className={label}>{t("tools.rcp.form.email")}</span>
          <input className={`${input} mt-1`} type="email" maxLength={200} autoComplete="email" value={f.ownerEmail} onChange={(e) => setF({ ...f, ownerEmail: e.target.value })} placeholder={t("tools.rcp.form.optional")} />
        </label>
        <label className="block min-w-0">
          <span className={label}>{t("tools.rcp.form.language")}</span>
          <select className={`${input} mt-1`} value={f.locale} onChange={(e) => setF({ ...f, locale: e.target.value === "fr" ? "fr" : "en" })}>
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </label>
      </div>
      <p className="mt-2 font-dm text-xs text-[#7A8FA6]">{t("tools.rcp.form.emailHint")}</p>
      {error && <p className="mt-4 font-dm text-sm text-red-700" role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary mt-6 w-full justify-center py-3.5 disabled:opacity-60">
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Sparkles size={16} aria-hidden />} {t("tools.rcp.form.submit")}
      </button>
      <p className="mt-3 font-dm text-xs text-[#7A8FA6]">{t("tools.rcp.form.note")}</p>
    </form>
    </div>
  );
}

function Panel({ testId, children }: { testId: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-[26px] bg-white shadow-[0_0_0_1px_rgba(13,27,42,0.07),0_40px_90px_-45px_rgba(13,27,42,0.4)]" data-testid={testId}>
      {children}
    </div>
  );
}

/** "/nos-services/" -> "nos services" */
function decodePath(p: string): string {
  let s = p;
  try {
    s = decodeURIComponent(p);
  } catch {
    /* keep it as it is */
  }
  return s.replace(/^\/|\/$|\.(html?|php|aspx?)$/g, "").replace(/[-_]+/g, " ").replace(/\//g, " / ").slice(0, 60);
}

function PrivateLink({ copied, onCopy, className = "", plain = false }: { copied: boolean; onCopy: () => void; className?: string; plain?: boolean }) {
  const t = useT();
  return (
    <div className={`${plain ? "" : "rounded-2xl bg-[#F6F8FB] p-5"} ${className}`}>
      <p className="flex items-center gap-2 font-dm text-sm font-semibold text-[#0D1B2A]">
        <Lock size={14} className="shrink-0 text-[#5A6E84]" aria-hidden /> {t("tools.rcp.manageLink.title")}
      </p>
      <p className="mt-1.5 font-dm text-xs leading-relaxed text-[#5A6E84]">{t("tools.rcp.manageLink.body")}</p>
      <button type="button" onClick={onCopy} className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#D2DCE8] bg-white px-4 py-2 font-dm text-xs font-semibold text-[#0D1B2A] transition hover:border-[#0B1726]">
        {copied ? <Check size={13} className="text-[#0E7C66]" aria-hidden /> : <Copy size={13} aria-hidden />} {copied ? t("tools.rcp.copied") : t("tools.rcp.manageLink.copy")}
      </button>
    </div>
  );
}
