"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, Code2, Copy, CreditCard, ExternalLink, Link2, Loader2, Plus, RefreshCw, Search, Trash2, Wand2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import ReceptionistChat, { type ChatContact } from "@/components/receptionist/ReceptionistChat";
import { DEFAULT_ACCENT } from "@/components/receptionist/accent";
import type { Facts, Knowledge } from "@/lib/receptionist/knowledge";
import KnowledgeEditor from "./KnowledgeEditor";

// The interactive parts of the owner's manage page. Every call carries the
// manage token in its path; the server checks it each time.

const input =
  "w-full px-4 py-3 border border-[#D2DCE8] rounded-xl text-base sm:text-sm font-dm text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20 focus:border-[#2251A3] bg-white";
const label = "font-dm text-sm font-semibold text-[#0D1B2A]";
const hint = "mt-1 block font-dm text-xs leading-relaxed text-[#5A6E84]";

async function post(path: string, body?: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, data: {} };
  }
}

/** While a build runs, refresh the page every few seconds. */
export function BuildingRefresher() {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}

/** Back from paying: switch to the live page by itself, usually within seconds. */
export function PaymentLanding({ token, session }: { token: string; session: string | null }) {
  const t = useT();
  const router = useRouter();
  const [late, setLate] = useState(false);
  const tries = useRef(0);
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const go = async () => {
      const r = await post(`/api/receptionist/m/${token}/confirm`, { session });
      if (stop) return;
      if (r.ok && r.data.live) {
        router.refresh();
        return;
      }
      tries.current += 1;
      if (tries.current >= 12) setLate(true);
      else timer = setTimeout(go, 3000);
    };
    timer = setTimeout(go, 800);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [token, session, router]);
  return (
    <div className="mb-6 flex items-center gap-3 rounded-2xl border border-[#BFE3D3] bg-[#EDF8F3] p-4 font-dm text-sm text-[#0B5D4D] sm:p-5" role="status" data-testid="rcp-paid-pending">
      {late ? <CheckCircle2 size={18} className="shrink-0" aria-hidden /> : <Loader2 size={18} className="shrink-0 animate-spin" aria-hidden />}
      {late ? t("tools.rcp.manage.paidLate") : t("tools.rcp.manage.paidPending")}
    </div>
  );
}

export interface SettingsValue {
  name: string;
  greeting: string;
  hoursOverride: string;
  leadEmail: string;
  extraFaqs: Array<{ q: string; a: string }>;
  color: string;
  position: "left" | "right";
  teaser: boolean;
  sites: string[];
  facts: Facts;
}

const COLORS = [DEFAULT_ACCENT, "#1D4ED8", "#0E7C66", "#7C3AED", "#BE123C", "#C2611A", "#111827"];

/** `named`: the greeting an assistant with a name uses, with {assistant} in it. */
interface Defaults { greeting: string; named: string; email: string; domain: string }
const standardGreeting = (name: string, d: Defaults) => (name.trim() ? d.named.replace("{assistant}", () => name.trim()) : d.greeting);

export type TabId = "knows" | "customise" | "contacts" | "install";

/**
 * The workspace: tabs on the left, and on the right the chat exactly as
 * visitors see it, changing as the owner edits.
 */
export function Workspace({
  token, publicId, initial, defaults, businessName, contact, suggestions, demoNote, tabs, site, pagesNote, rebuild, contacts, install,
}: {
  token: string;
  publicId: string;
  initial: SettingsValue;
  defaults: Defaults;
  businessName: string;
  contact: ChatContact;
  suggestions: string[];
  demoNote: string | null;
  tabs: Array<{ id: TabId; label: string; count?: number }>;
  /** What the website itself says (the owner's edits are in the settings). */
  site: Knowledge;
  pagesNote: string;
  rebuild: React.ReactNode;
  contacts: React.ReactNode;
  install: React.ReactNode;
}) {
  const t = useT();
  const [tab, setTab] = useState<TabId>("knows");
  const [s, setS] = useState<SettingsValue>(initial);
  const form = useSave(token, s, setS, initial);
  const bar = useRef<HTMLDivElement>(null);

  // The tabs are links too: #contacts in an email opens that tab.
  // Read on arrival and when the hash changes, not after each save (which
  // refreshes `tabs` and used to jump back to the tab in the address).
  const ids = tabs.map((x) => x.id).join(",");
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1) as TabId;
      if (ids.split(",").includes(h)) setTab(h);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [ids]);

  function move(e: React.KeyboardEvent) {
    const i = tabs.findIndex((x) => x.id === tab);
    const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1;
    if (n < 0 || n >= tabs.length) return;
    setTab(tabs[n].id);
    bar.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[n]?.focus();
  }

  return (
    <div className="mt-8 grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_440px]">
      <section className="order-2 min-w-0 overflow-hidden rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(13,27,42,0.07),0_24px_60px_-36px_rgba(13,27,42,0.32)] lg:order-1">
        <div ref={bar} role="tablist" aria-label={businessName} onKeyDown={move} className="flex gap-1 overflow-x-auto border-b border-[#E8EDF4] px-2 [scrollbar-width:none] sm:px-5">
          {tabs.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              id={`rcp-tab-${x.id}`}
              aria-selected={tab === x.id}
              aria-controls={`rcp-panel-${x.id}`}
              tabIndex={tab === x.id ? 0 : -1}
              onClick={() => setTab(x.id)}
              className={`relative shrink-0 whitespace-nowrap px-2.5 py-4 font-dm text-[13px] sm:px-3 sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2251A3] ${tab === x.id ? "text-[#0D1B2A]" : "text-[#5A6E84] hover:text-[#0D1B2A]"}`}
            >
              {x.label}
              {x.count ? <span className="ml-2 rounded-full bg-[#E8731C] px-2 py-0.5 text-[11px] font-bold text-white">{x.count}</span> : null}
              {tab === x.id && <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-[#0B1726]" aria-hidden />}
            </button>
          ))}
        </div>
        {tabs.map((x) => (
          <div key={x.id} role="tabpanel" id={`rcp-panel-${x.id}`} aria-labelledby={`rcp-tab-${x.id}`} hidden={tab !== x.id} className="p-5 sm:p-8">
            {x.id === "contacts" ? contacts : x.id === "install" ? install : (
              // Two tabs, one set of edits: Save keeps both.
              <SaveForm {...form}>
                {x.id === "knows" ? (
                  <KnowledgeEditor site={site} s={s} setS={setS} pagesNote={pagesNote} rebuild={rebuild} />
                ) : (
                  <LookFields s={s} setS={setS} defaults={defaults} />
                )}
              </SaveForm>
            )}
          </div>
        ))}
      </section>

      <aside className="order-1 min-w-0 lg:sticky lg:top-28 lg:order-2" aria-labelledby="rcp-try">
        <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
          <h2 id="rcp-try" className="font-syne text-lg font-bold text-[#0D1B2A]">{t("tools.rcp.manage.try")}</h2>
          <p className="font-dm text-xs text-[#5A6E84]">{t("tools.rcp.manage.preview")}</p>
        </div>
        <ReceptionistChat
          publicId={publicId}
          surface="demo"
          manageToken={token}
          businessName={businessName}
          assistantName={s.name}
          greeting={s.greeting.trim() || standardGreeting(s.name, defaults)}
          contact={contact}
          site={defaults.domain}
          color={s.color}
          suggestions={suggestions}
        />
        {demoNote && <p className="mt-3 px-1 font-dm text-xs text-[#5A6E84]">{demoNote}</p>}
      </aside>
    </div>
  );
}

type SetSettings = (v: SettingsValue) => void;

/** One saver for the whole workspace. */
function useSave(token: string, s: SettingsValue, setS: SetSettings, saved: SettingsValue) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [base, setBase] = useState(() => JSON.stringify(saved));
  const dirty = JSON.stringify(s) !== base;

  // Leaving with unsaved edits: the browser asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const latest = useRef(s);
  latest.current = s;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const sent = s;
    setBusy(true);
    setMsg(null);
    const r = await post(`/api/receptionist/m/${token}/settings`, {
      ...s,
      extraFaqs: s.extraFaqs.filter((f) => f.q.trim() && f.a.trim()),
      sites: s.sites.filter((x) => x.trim()),
    });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: t("tools.rcp.manage.saved") } : { ok: false, text: String(r.data.error ?? t("tools.rcp.err.network")) });
    if (r.ok) {
      const next = (r.data.settings as SettingsValue | undefined) ?? s;
      // Typed while it was saving: kept, and still marked as unsaved.
      if (latest.current === sent) setS(next);
      setBase(JSON.stringify(next));
      router.refresh();
    }
  }
  return { busy, msg, dirty, save };
}

function SaveForm({ busy, msg, dirty, save, children }: ReturnType<typeof useSave> & { children: React.ReactNode }) {
  const t = useT();
  return (
    <form onSubmit={save} data-testid="rcp-settings">
      {children}
      <div className="sticky bottom-0 -mx-5 -mb-5 mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#E8EDF4] bg-white/95 px-5 py-4 backdrop-blur sm:-mx-8 sm:-mb-8 sm:px-8">
        <button type="submit" disabled={busy || !dirty} className="btn-primary disabled:opacity-40" data-testid="rcp-save">
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden />} {t("tools.rcp.manage.save")}
        </button>
        {msg && !(msg.ok && dirty) ? (
          <p className={`min-w-0 flex-1 font-dm text-sm ${msg.ok ? "text-[#0B5D4D]" : "text-red-700"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p>
        ) : dirty ? (
          <p className="font-dm text-sm text-[#5A6E84]">{t("tools.rcp.manage.unsaved")}</p>
        ) : null}
      </div>
    </form>
  );
}

function LookFields({ s, setS, defaults }: { s: SettingsValue; setS: SetSettings; defaults: Defaults }) {
  const t = useT();
  const color = s.color || DEFAULT_ACCENT;

  return (
    <div>
      <Group title={t("tools.rcp.manage.gLook")} body={t("tools.rcp.manage.gLookBody")}>
        <label className="block">
          <span className={label}>{t("tools.rcp.manage.name")}</span>
          <input className={`${input} mt-2`} maxLength={40} value={s.name} placeholder={t("tools.rcp.form.assistantPh")} onChange={(e) => setS({ ...s, name: e.target.value })} data-testid="rcp-assistant-name" />
          <span className="mt-1.5 block font-dm text-xs text-[#5A6E84]">{t("tools.rcp.manage.nameHint")}</span>
        </label>
        <label className="block">
          <span className={label}>{t("tools.rcp.manage.greeting")}</span>
          <textarea className={`${input} mt-2 min-h-[84px]`} maxLength={300} value={s.greeting} placeholder={standardGreeting(s.name, defaults)} onChange={(e) => setS({ ...s, greeting: e.target.value })} />
        </label>
        <fieldset>
          <legend className={label}>{t("tools.rcp.manage.color")}</legend>
          <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
            {COLORS.map((c) => {
              const on = color.toLowerCase() === c.toLowerCase();
              return (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={on}
                  onClick={() => setS({ ...s, color: c === DEFAULT_ACCENT ? "" : c })}
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2251A3] focus-visible:ring-offset-2 ${on ? "ring-2 ring-[#0D1B2A] ring-offset-2" : ""}`}
                  style={{ background: c }}
                >
                  {on && <Check size={16} aria-hidden />}
                </button>
              );
            })}
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#D2DCE8] pl-1.5 pr-4 font-dm text-xs font-semibold text-[#0D1B2A] hover:border-[#0B1726]">
              <input type="color" value={color} onChange={(e) => setS({ ...s, color: e.target.value })} className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0" data-testid="rcp-color" />
              {t("tools.rcp.manage.colorOwn")}
            </label>
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <fieldset>
            <legend className={label}>{t("tools.rcp.manage.side")}</legend>
            <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-[#F2F5F9] p-1">
              {(["left", "right"] as const).map((x) => (
                <button key={x} type="button" aria-pressed={s.position === x} onClick={() => setS({ ...s, position: x })} className={`rounded-lg px-3 py-2 font-dm text-sm font-semibold transition ${s.position === x ? "bg-white text-[#0D1B2A] shadow-sm" : "text-[#5A6E84]"}`}>
                  {t(`tools.rcp.manage.side.${x}`)}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-start gap-3 sm:pt-7">
            <input type="checkbox" checked={s.teaser} onChange={(e) => setS({ ...s, teaser: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0B1726]" />
            <span>
              <span className={label}>{t("tools.rcp.manage.teaser")}</span>
              <span className={hint}>{t("tools.rcp.manage.teaserHint")}</span>
            </span>
          </label>
        </div>
      </Group>

      <Group title={t("tools.rcp.manage.gDelivery")} body={t("tools.rcp.manage.gDeliveryBody")} last>
        <label className="block">
          <span className={label}>{t("tools.rcp.manage.leadEmail")}</span>
          <input className={`${input} mt-2`} type="email" maxLength={200} value={s.leadEmail} placeholder={defaults.email || "you@example.com"} onChange={(e) => setS({ ...s, leadEmail: e.target.value })} />
          <span className={hint}>{t("tools.rcp.manage.leadEmailHint")}</span>
        </label>
        <div>
          <p className={label}>{t("tools.rcp.manage.sites")}</p>
          <span className={hint}>{t("tools.rcp.manage.sitesHint", { domain: defaults.domain })}</span>
          <div className="mt-3 space-y-2" data-testid="rcp-sites">
            {s.sites.map((x, i) => (
              <div key={i} className="flex items-center gap-2">
                <input className={input} value={x} maxLength={300} inputMode="url" placeholder="shop.example.com" aria-label={t("tools.rcp.manage.sites")} onChange={(e) => setS({ ...s, sites: s.sites.map((y, j) => (j === i ? e.target.value : y)) })} />
                <button type="button" className="rounded-full p-2 text-[#5A6E84] hover:bg-[#F2F5F9] hover:text-red-700" aria-label={t("tools.rcp.manage.siteRemove")} onClick={() => setS({ ...s, sites: s.sites.filter((_, j) => j !== i) })}>
                  <Trash2 size={16} aria-hidden />
                </button>
              </div>
            ))}
          </div>
          {s.sites.length < 3 && (
            <button type="button" className={`${pill} mt-3`} onClick={() => setS({ ...s, sites: [...s.sites, ""] })}>
              <Plus size={14} aria-hidden /> {t("tools.rcp.manage.siteAdd")}
            </button>
          )}
        </div>
      </Group>
    </div>
  );
}

const pill =
  "inline-flex items-center gap-2 rounded-full border border-[#D2DCE8] bg-white px-4 py-2 font-dm text-xs font-semibold text-[#0D1B2A] transition hover:border-[#0B1726] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2251A3]";

function Group({ title, body, last = false, children }: { title: string; body: string; last?: boolean; children: React.ReactNode }) {
  return (
    <div className={last ? "" : "mb-8 border-b border-[#E8EDF4] pb-8"}>
      <h3 className="font-syne text-lg font-bold text-[#0D1B2A]">{title}</h3>
      <p className="mt-1 font-dm text-sm text-[#5A6E84]">{body}</p>
      <div className="mt-5 space-y-6">{children}</div>
    </div>
  );
}

/** `nextLabel`: when the next rebuild is allowed, formatted by the server; null when allowed now. */
export function RebuildButton({ token, nextLabel }: { token: string; nextLabel: string | null }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setErr(null);
    const r = await post(`/api/receptionist/m/${token}/rebuild`);
    setBusy(false);
    if (r.ok) router.refresh();
    else setErr(String(r.data.error ?? t("tools.rcp.err.network")));
  }

  return (
    <div>
      <button type="button" onClick={go} disabled={busy || !!nextLabel} className={pill}>
        {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />} {t("tools.rcp.manage.rebuild")}
      </button>
      {nextLabel && <p className="mt-1.5 font-dm text-xs text-[#5A6E84]">{t("tools.rcp.manage.rebuildNext", { when: nextLabel })}</p>}
      {err && <p className="mt-1.5 font-dm text-xs text-red-700" role="alert">{err}</p>}
    </div>
  );
}

/** Opens the payment page ("checkout") or the billing page ("billing"). */
export function PayButton({ token, kind, tone = "dark", disabled = false, children }: { token: string; kind: "checkout" | "billing"; tone?: "light" | "dark" | "plain"; disabled?: boolean; children: React.ReactNode }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setErr(null);
    const r = await post(`/api/receptionist/m/${token}/${kind}`);
    if (r.ok && typeof r.data.url === "string" && /^https:\/\//.test(r.data.url)) {
      window.location.href = r.data.url;
      return;
    }
    setBusy(false);
    setErr(String(r.data.error ?? t("tools.rcp.err.network")));
  }
  const look =
    tone === "light"
      ? "flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-4 font-dm text-base font-semibold text-[#0B1726] transition hover:bg-[#F3EEE6] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8731C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1726]"
      : tone === "plain" ? pill : "btn-primary disabled:opacity-60";
  return (
    <div className="min-w-0">
      <button type="button" onClick={go} disabled={busy || disabled} className={look} data-testid={kind === "checkout" ? "rcp-go-live" : "rcp-billing"}>
        {children}
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : kind === "checkout" ? <ArrowRight size={18} aria-hidden /> : <CreditCard size={14} aria-hidden />}
      </button>
      {err && <p className={`mt-2 font-dm text-sm ${tone === "light" ? "text-[#FFC9B0]" : "text-red-700"}`} role="alert">{err}</p>}
    </div>
  );
}

function CopyLine({ text, testId, label: name }: { text: string; testId: string; label: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  const ref = useRef<HTMLElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 2500);
    } catch {
      // Clipboard blocked: select it, ready for Ctrl+C.
      if (ref.current) window.getSelection()?.selectAllChildren(ref.current);
    }
  }
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl bg-[#0B1726] p-4 sm:flex-row sm:items-center">
      <code ref={ref} className="min-w-0 flex-1 break-all font-mono text-xs leading-relaxed text-[#E8EEF6]" data-testid={testId}>{text}</code>
      <button type="button" onClick={copy} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 font-dm text-sm font-semibold text-[#0B1726] transition hover:bg-[#F3EEE6]">
        {done ? <Check size={15} className="text-[#0E7C66]" aria-hidden /> : <Copy size={15} aria-hidden />} {done ? t("tools.rcp.copied") : name}
      </button>
    </div>
  );
}

const PLATFORMS = ["wordpress", "wix", "squarespace", "shopify", "webflow", "gtm", "other"] as const;

/** Three ways onto the website: we do it, paste one line, or share the link. */
export function InstallCenter({ token, code, link, domain, installed }: { token: string; code: string; link: string; domain: string; installed: string | null }) {
  const t = useT();
  const router = useRouter();
  const [way, setWay] = useState<"us" | "code" | "link">(installed ? "code" : "us");
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]>("wordpress");
  const [ask, setAsk] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [check, setCheck] = useState<"idle" | "busy" | "found" | "missing" | "unreachable" | "error">("idle");

  async function install() {
    setAsk("busy");
    setAsk((await post(`/api/receptionist/m/${token}/install`)).ok ? "done" : "error");
  }
  async function verify() {
    setCheck("busy");
    const r = await post(`/api/receptionist/m/${token}/check`);
    const v = r.data.result;
    setCheck(r.ok && (v === "found" || v === "missing" || v === "unreachable") ? v : "error");
    if (v === "found") setTimeout(() => router.refresh(), 1200);
  }

  const ways = [
    { id: "us" as const, icon: Wand2, title: t("tools.rcp.install.wUs"), body: t("tools.rcp.install.wUsBody") },
    { id: "code" as const, icon: Code2, title: t("tools.rcp.install.wCode"), body: t("tools.rcp.install.wCodeBody") },
    { id: "link" as const, icon: Link2, title: t("tools.rcp.install.wLink"), body: t("tools.rcp.install.wLinkBody") },
  ];

  return (
    <div data-testid="rcp-install">
      {installed && (
        <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-[#E4F4EE] px-4 py-2 font-dm text-sm font-semibold text-[#0B5D4D]" data-testid="rcp-installed">
          <CheckCircle2 size={16} aria-hidden /> {t("tools.rcp.install.seen", { site: installed })}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t("tools.rcp.install.title", { domain })}>
        {ways.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={way === x.id}
            onClick={() => setWay(x.id)}
            data-testid={`rcp-way-${x.id}`}
            className={`flex min-w-0 gap-3.5 rounded-2xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2251A3] sm:flex-col sm:p-5 ${way === x.id ? "border-[#0B1726] bg-white shadow-[0_0_0_1px_#0B1726]" : "border-[#DCE4EE] bg-white hover:border-[#9FB1C6]"}`}
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${way === x.id ? "bg-[#0B1726] text-white" : "bg-[#F2F5F9] text-[#1B3A6B]"}`}>
              <x.icon size={18} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block font-syne text-base font-bold text-[#0D1B2A]">{x.title}</span>
              <span className="mt-1 block font-dm text-xs leading-relaxed text-[#5A6E84]">{x.body}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        {way === "us" && (
          <div className="flex flex-col gap-4 rounded-2xl bg-[#F6F8FB] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6" data-testid="rcp-install-for-me">
            <p className="max-w-xl font-dm text-sm leading-relaxed text-[#3A4A5C]">{t("tools.rcp.install.oneClickBody")}</p>
            {ask === "done" ? (
              <p className="inline-flex shrink-0 items-center gap-2 font-dm text-sm font-semibold text-[#0B5D4D] sm:max-w-[260px]" role="status">
                <CheckCircle2 size={18} className="shrink-0" aria-hidden /> {t("tools.rcp.install.oneClickDone")}
              </p>
            ) : (
              <div className="shrink-0">
                <button type="button" onClick={install} disabled={ask === "busy"} className="btn-primary w-full justify-center disabled:opacity-60" data-testid="rcp-install-button">
                  {ask === "busy" && <Loader2 size={16} className="animate-spin" aria-hidden />} {t("tools.rcp.install.oneClickButton")}
                </button>
                {ask === "error" && <p className="mt-2 font-dm text-sm text-red-700" role="alert">{t("tools.rcp.err.network")}</p>}
              </div>
            )}
          </div>
        )}

        {way === "code" && (
          <div className="space-y-5 rounded-2xl bg-[#F6F8FB] p-5 sm:p-6">
            <Step n={1} title={t("tools.rcp.install.s1")}>
              <CopyLine text={code} testId="rcp-embed-code" label={t("tools.rcp.manage.copyCode")} />
            </Step>
            <Step n={2} title={t("tools.rcp.install.s2")}>
              <div className="flex flex-wrap gap-2" data-testid="rcp-where">
                {PLATFORMS.map((p) => (
                  <button key={p} type="button" aria-pressed={platform === p} onClick={() => setPlatform(p)} className={`rounded-full px-4 py-2 font-dm text-xs font-semibold transition ${platform === p ? "bg-[#0B1726] text-white" : "border border-[#D2DCE8] bg-white text-[#3A4A5C] hover:border-[#0B1726]"}`}>
                    {t(`tools.rcp.install.p.${p}.name`)}
                  </button>
                ))}
              </div>
              <p className="mt-3 rounded-xl bg-white p-4 font-dm text-sm leading-relaxed text-[#3A4A5C]" aria-live="polite">{t(`tools.rcp.install.p.${platform}.how`)}</p>
            </Step>
            <Step n={3} title={t("tools.rcp.install.s3")}>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={verify} disabled={check === "busy"} className={pill} data-testid="rcp-check">
                  {check === "busy" ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Search size={14} aria-hidden />} {t("tools.rcp.install.check", { domain })}
                </button>
                {check !== "idle" && check !== "busy" && (
                  <p className={`flex min-w-0 basis-full items-start gap-2 font-dm text-sm ${check === "found" ? "font-semibold text-[#0B5D4D]" : "text-[#8A4B08]"}`} role="status" data-testid="rcp-check-result">
                    {check === "found" ? <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden /> : <AlertTriangle size={17} className="mt-0.5 shrink-0" aria-hidden />}
                    {check === "error" ? t("tools.rcp.err.network") : t(`tools.rcp.install.check.${check}`, { domain })}
                  </p>
                )}
              </div>
            </Step>
          </div>
        )}

        {way === "link" && (
          <div className="space-y-4 rounded-2xl bg-[#F6F8FB] p-5 sm:p-6">
            <p className="font-dm text-sm leading-relaxed text-[#3A4A5C]">{t("tools.rcp.install.linkBody")}</p>
            <CopyLine text={link} testId="rcp-chat-link" label={t("tools.rcp.install.copyLink")} />
            <a href={link} target="_blank" rel="noopener noreferrer" className={pill}>
              <ExternalLink size={14} aria-hidden /> {t("tools.rcp.install.openLink")}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 gap-4">
      <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white font-dm text-xs font-bold text-[#0D1B2A] shadow-sm sm:flex" aria-hidden>{n}</span>
      <div className="min-w-0 flex-1">
        <p className="mb-2.5 font-dm text-sm font-semibold text-[#0D1B2A] sm:pt-1">{title}</p>
        {children}
      </div>
    </div>
  );
}
