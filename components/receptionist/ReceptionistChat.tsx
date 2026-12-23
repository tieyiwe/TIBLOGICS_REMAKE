"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, CalendarCheck, Check, ChevronDown, Loader2, Mail, MessageCircle, Phone, RotateCcw, UserRound, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { accentOf } from "./accent";

// The receptionist's chat window: on our page (demo), on the owner's manage
// page, and inside the iframe on the customer's site (embed). Replies are
// shown as plain text (React escapes them) as they are written; the only
// links are the business's validated contact details.
//
// The conversation is kept for this browser tab, so it survives moving from
// page to page on the business's site. A reply that fails before its first
// word is tried once more by itself; after that, one tap sends it again.

export interface ChatContact {
  phone: string;
  email: string;
  whatsapp: string;
  bookingUrl: string;
}

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const MAX = 500;
const HISTORY = 10;
const KEEP = 40;
const KEEP_MS = 12 * 3_600_000;
/** No word for this long: give up on the reply. */
const SILENCE_MS = 40_000;

const field =
  "w-full rounded-xl border border-[#D2DCE8] bg-white px-3.5 py-2.5 font-dm text-base text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:border-[#2251A3] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20 sm:text-sm";

const CSS = `
@keyframes rcp-dot { 0%, 60%, 100% { transform: translateY(0); opacity: .35 } 30% { transform: translateY(-4px); opacity: 1 } }
@keyframes rcp-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
.rcp-dot { animation: rcp-dot 1.1s ease-in-out infinite }
.rcp-in { animation: rcp-in .22s ease-out both }
.rcp-scroll { scrollbar-width: thin; scrollbar-color: #C9D4E2 transparent }
@media (prefers-reduced-motion: reduce) { .rcp-dot, .rcp-in { animation: none } }
`;

type SendResult =
  | { ok: true; reply: string; offerLead: boolean; remaining: number | null }
  | { ok: false; retry: boolean; code?: string; error?: string };

/** One request. `onText` gets the reply so far, each time it grows. */
async function ask(body: unknown, onText: (text: string) => void, signal: AbortSignal): Promise<SendResult> {
  const ctl = new AbortController();
  const stop = () => ctl.abort();
  signal.addEventListener("abort", stop, { once: true });
  let quiet = setTimeout(stop, SILENCE_MS);
  let text = "";
  try {
    const res = await fetch("/api/receptionist/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    if (!res.ok || !res.body || !(res.headers.get("content-type") ?? "").includes("ndjson")) {
      const d = await res.json().catch(() => ({}));
      if (res.ok && typeof d.reply === "string") return { ok: true, reply: d.reply, offerLead: !!d.offerLead, remaining: d.remaining ?? null };
      return { ok: false, retry: res.status >= 500 && d.code !== "budget", code: d.code, error: d.error };
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      clearTimeout(quiet);
      quiet = setTimeout(stop, SILENCE_MS);
      buf += done ? dec.decode() : dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const l of lines) {
        if (!l) continue;
        const o = JSON.parse(l) as { d?: string; done?: boolean; reply?: string; offerLead?: boolean; remaining?: number | null; error?: string; code?: string };
        if (o.done) return { ok: true, reply: o.reply || text, offerLead: !!o.offerLead, remaining: o.remaining ?? null };
        if (o.error) return { ok: false, retry: false, code: o.code, error: o.error };
        if (o.d) onText((text += o.d));
      }
      // The connection closed without the closing line.
      if (done) return { ok: false, retry: !text };
    }
  } catch {
    return { ok: false, retry: !text && !signal.aborted };
  } finally {
    clearTimeout(quiet);
    signal.removeEventListener("abort", stop);
  }
}

function contactItems(c: ChatContact, bookLabel: string) {
  const wa = c.whatsapp.replace(/[^\d]/g, "");
  return [
    /^https:\/\//.test(c.bookingUrl) && { href: c.bookingUrl, icon: CalendarCheck, label: bookLabel, match: c.bookingUrl, tab: true },
    c.phone && { href: `tel:${c.phone.replace(/[^\d+]/g, "")}`, icon: Phone, label: c.phone, match: c.phone, tab: false },
    wa.length >= 6 && { href: `https://wa.me/${wa}`, icon: MessageCircle, label: "WhatsApp", match: "", tab: true },
    c.email && { href: `mailto:${c.email}`, icon: Mail, label: c.email, match: c.email, tab: false },
  ].filter(Boolean) as Array<{ href: string; icon: typeof Phone; label: string; match: string; tab: boolean }>;
}
type ContactItem = ReturnType<typeof contactItems>[number];
const linkProps = (i: ContactItem) => (i.tab ? { target: "_blank", rel: "noopener noreferrer" } : {});

function ContactLinks({ items }: { items: ContactItem[] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <a
          key={i.href}
          href={i.href}
          {...linkProps(i)}
          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#D2DCE8] bg-white px-3 py-1.5 font-dm text-xs font-semibold text-[#1B3A6B] transition-colors hover:border-[#1B3A6B]"
        >
          <i.icon size={13} aria-hidden className="shrink-0" />
          <span className="truncate">{i.label}</span>
        </a>
      ))}
    </div>
  );
}

/** Plain text, with the business's own phone, email and booking page made tappable. */
function Linked({ text, items, site }: { text: string; items: ContactItem[]; site?: string }) {
  const parts = useMemo(() => {
    type Part = string | { item: ContactItem; text: string };
    let out: Part[] = [text];
    for (const item of items) {
      if (item.match.length < 5) continue;
      out = out.flatMap((p) => {
        if (typeof p !== "string") return [p];
        const bits = p.split(item.match);
        return bits.flatMap((b, i) => (i ? [{ item, text: item.match }, b] : [b]));
      });
    }
    // Pages of the business's own website, and nothing else.
    if (site) {
      out = out.flatMap((p): Part[] => {
        if (typeof p !== "string") return [p];
        return p.split(/(https?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?])/).map((b): Part => {
          if (!/^https?:/.test(b)) return b;
          try {
            const h = new URL(b).hostname.replace(/^www\./, "");
            return h === site || h.endsWith(`.${site}`) ? { item: { href: b, icon: Mail, label: b, match: "", tab: true }, text: b.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") } : b;
          } catch {
            return b;
          }
        });
      });
    }
    return out;
  }, [text, items, site]);
  return (
    <>
      {parts.map((p, i) =>
        typeof p === "string" ? p : (
          <a key={i} href={p.item.href} {...linkProps(p.item)} className="font-semibold underline underline-offset-2 [overflow-wrap:anywhere]">
            {p.text}
          </a>
        ),
      )}
    </>
  );
}

export default function ReceptionistChat({
  publicId,
  surface,
  manageToken,
  lang,
  businessName,
  assistantName = "",
  greeting,
  contact,
  site,
  color,
  suggestions = [],
  className = "",
  size = "card",
  focusKey = 0,
  onClose,
  footer,
}: {
  publicId: string;
  surface: "demo" | "embed";
  /** The owner's manage token (manage page only): lets the owner try a live bot. */
  manageToken?: string;
  /** The chat window's language on a business's site (sent so replies and errors match). */
  lang?: string;
  businessName: string;
  /** The name the owner gave it, if any. */
  assistantName?: string;
  greeting: string;
  contact: ChatContact;
  /** The business's domain: its own pages become links in replies. */
  site?: string;
  /** The owner's colour (#RRGGBB), or the default. */
  color?: string;
  /** Opening questions this assistant can answer. */
  suggestions?: string[];
  className?: string;
  /** "card": a fixed-height card. "fill": the parent's height (iframe). */
  size?: "card" | "fill";
  /** Places the cursor in the box each time it goes up. */
  focusKey?: number;
  /** Shows a close button (the iframe on a customer's site). */
  onClose?: () => void;
  footer?: React.ReactNode;
}) {
  const t = useT();
  const { bg, ink } = accentOf(color);
  const shown = assistantName.trim() || businessName;
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [leadOpen, setLeadOpen] = useState(false);
  const [leadDone, setLeadDone] = useState(false);
  const [lead, setLead] = useState({ name: "", contact: "", message: "", website: "" });
  const [leadBusy, setLeadBusy] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const sending = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const items = useMemo(() => contactItems(contact, t("tools.rcp.chat.book")), [contact, t]);
  const store = `tib-rcp-chat:${publicId}`;

  // ── This tab's conversation ──────────────────────────────────────────────
  useEffect(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(store) ?? "null") as { at: number; msgs: Msg[]; lead?: boolean } | null;
      if (v && Date.now() - v.at < KEEP_MS && Array.isArray(v.msgs)) {
        setMsgs(v.msgs.filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-KEEP));
        if (v.lead) setLeadDone(true);
      }
    } catch {
      /* storage blocked or empty: a fresh conversation */
    }
    return () => abort.current?.abort();
  }, [store]);
  const keep = useCallback(
    (m: Msg[], done: boolean) => {
      try {
        if (m.length || done) sessionStorage.setItem(store, JSON.stringify({ at: Date.now(), msgs: m.slice(-KEEP), lead: done }));
        else sessionStorage.removeItem(store);
      } catch {
        /* storage blocked */
      }
    },
    [store],
  );

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, draft, busy, leadOpen, leadDone, blocked, error]);

  // The box grows with the text, up to about five lines.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [input]);
  useEffect(() => {
    if (focusKey) box.current?.focus({ preventScroll: true });
  }, [focusKey]);

  /** `history` ends with the visitor's message still waiting for a reply. */
  async function deliver(history: Msg[]) {
    if (sending.current) return;
    sending.current = true;
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    setError(null);
    const body = { bot: publicId, surface, stream: true, messages: history.slice(-HISTORY), ...(manageToken ? { manage: manageToken } : {}), ...(lang ? { lang } : {}) };
    let r = await ask(body, setDraft, ctl.signal);
    if (!r.ok && r.retry && !ctl.signal.aborted) {
      await new Promise((x) => setTimeout(x, 900));
      r = await ask(body, setDraft, ctl.signal);
    }
    sending.current = false;
    if (ctl.signal.aborted) return;
    setBusy(false);
    setDraft(null);
    if (r.ok) {
      const next: Msg[] = [...history, { role: "assistant", content: r.reply }];
      setMsgs(next);
      keep(next, leadDone);
      if (r.offerLead && !leadDone) setLeadOpen(true);
      if (typeof r.remaining === "number") setRemaining(r.remaining);
    } else if (r.code === "capped" || r.code === "unavailable" || r.code === "demo_limit") {
      setBlocked(r.error ?? t("tools.rcp.chat.capped"));
    } else {
      setError(r.error ?? t("tools.rcp.err.network"));
    }
  }

  function send(text: string) {
    const content = text.trim().slice(0, MAX);
    if (!content || sending.current || blocked) return;
    // An unanswered message stays above; the new one follows it.
    const next: Msg[] = [...msgs, { role: "user", content }];
    setMsgs(next);
    setInput("");
    void deliver(next);
  }

  function restart() {
    abort.current?.abort();
    sending.current = false;
    setMsgs([]);
    setDraft(null);
    setBusy(false);
    setError(null);
    setLeadOpen(false);
    setLeadDone(false);
    setLead({ name: "", contact: "", message: "", website: "" });
    keep([], false);
    box.current?.focus({ preventScroll: true });
  }

  async function sendLead(e: React.FormEvent) {
    e.preventDefault();
    if (leadBusy) return;
    setLeadBusy(true);
    setLeadError(null);
    try {
      const res = await fetch("/api/receptionist/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bot: publicId, ...lead, transcript: msgs.slice(-HISTORY), ...(lang ? { lang } : {}) }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setLeadDone(true);
        setLeadOpen(false);
        keep(msgs, true);
      } else setLeadError(d.error ?? t("tools.rcp.err.invalid"));
    } catch {
      setLeadError(t("tools.rcp.err.network"));
    } finally {
      setLeadBusy(false);
    }
  }

  const fresh = msgs.length === 0 && !busy;
  const waiting = busy && !draft;
  const headBtn = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full opacity-80 transition hover:bg-white/15 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current";

  return (
    <div
      className={`flex min-w-0 flex-col overflow-hidden bg-white ${
        size === "fill" ? "h-full" : "h-[min(680px,82vh)] min-h-[480px] rounded-[22px] shadow-[0_0_0_1px_rgba(13,27,42,0.07),0_30px_70px_-30px_rgba(13,27,42,0.38)]"
      } ${className}`}
      data-testid="rcp-chat"
    >
      <style>{CSS}</style>
      <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5" style={{ background: bg, color: ink }}>
        <span aria-hidden className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white font-syne text-lg font-bold text-[#0D1B2A]">
          {([...shown.trim()][0] ?? "?").toUpperCase()}
          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 bg-[#22A06B]" style={{ borderColor: bg }} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-syne text-base font-bold leading-tight" data-testid="rcp-name">{shown}</p>
          <p className="mt-0.5 truncate font-dm text-xs opacity-80">{shown === businessName ? t("tools.rcp.chat.subtitle") : t("tools.rcp.chat.subtitleNamed", { name: businessName })}</p>
        </div>
        {(msgs.length > 0 || leadDone) && !blocked && (
          <button type="button" onClick={restart} className={headBtn} aria-label={t("tools.rcp.chat.restart")} title={t("tools.rcp.chat.restart")}>
            <RotateCcw size={17} aria-hidden />
          </button>
        )}
        {onClose && (
          <button type="button" onClick={onClose} className={headBtn} aria-label={t("tools.rcp.chat.close")} data-testid="rcp-close">
            <ChevronDown size={22} aria-hidden />
          </button>
        )}
      </div>

      <div ref={scroller} className="rcp-scroll flex-1 space-y-4 overflow-y-auto overscroll-contain bg-[#F6F8FB] px-4 py-5 sm:px-6" role="log" aria-live="polite" aria-busy={busy}>
        <Bubble role="assistant" accent={bg} ink={ink} name={shown}>
          {greeting || t("tools.rcp.chat.defaultGreeting", { name: businessName })}
        </Bubble>

        {fresh && suggestions.length > 0 && !blocked && (
          <div className="rcp-in flex flex-wrap gap-2 pl-10" data-testid="rcp-suggestions">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="rounded-full border border-[#CFDAE8] bg-white px-4 py-2 text-left font-dm text-sm font-medium text-[#1B3A6B] transition hover:border-[#1B3A6B] hover:shadow-[0_4px_14px_-6px_rgba(13,27,42,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2251A3]"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {msgs.map((m, i) => (
          <Bubble key={i} role={m.role} accent={bg} ink={ink} name={shown}>
            {m.role === "assistant" ? <Linked text={m.content} items={items} site={site} /> : m.content}
          </Bubble>
        ))}
        {draft && (
          <Bubble role="assistant" accent={bg} ink={ink} name={shown}>
            {draft}
          </Bubble>
        )}
        {waiting && (
          <Bubble role="assistant" accent={bg} ink={ink} name={shown}>
            <span className="flex h-5 items-center gap-1" role="status" aria-label={t("tools.rcp.chat.typing")}>
              {[0, 1, 2].map((i) => (
                <span key={i} className="rcp-dot h-1.5 w-1.5 rounded-full bg-[#5A6E84]" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </span>
          </Bubble>
        )}

        {error && !busy && (
          <div className="ml-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3" role="alert">
            <p className="font-dm text-sm text-red-800">{error}</p>
            {msgs[msgs.length - 1]?.role === "user" && (
              <button type="button" onClick={() => void deliver(msgs)} className="inline-flex items-center gap-1.5 font-dm text-sm font-semibold text-red-800 underline underline-offset-2" data-testid="rcp-retry">
                <RotateCcw size={13} aria-hidden /> {t("tools.rcp.chat.retry")}
              </button>
            )}
          </div>
        )}

        {blocked && (
          <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4" role="status">
            <p className="font-dm text-sm text-amber-900">{blocked}</p>
            <ContactLinks items={items} />
          </div>
        )}

        {leadDone && (
          <div className="rcp-in flex items-start gap-2.5 rounded-2xl border border-[#BFE3D3] bg-[#EDF8F3] p-4 font-dm text-sm text-[#0B5D4D]" role="status">
            <Check size={17} className="mt-0.5 shrink-0" aria-hidden /> {t("tools.rcp.lead.thanks", { name: businessName })}
          </div>
        )}

        {leadOpen && !leadDone && (
          <form onSubmit={sendLead} className="rcp-in space-y-3 rounded-2xl border border-[#DCE4EE] bg-white p-4 shadow-[0_10px_30px_-18px_rgba(13,27,42,0.35)] sm:p-5" data-testid="rcp-lead-form">
            <div className="flex items-start justify-between gap-2">
              <p className="font-syne text-base font-bold leading-snug text-[#0D1B2A]">{t("tools.rcp.lead.title")}</p>
              <button type="button" onClick={() => setLeadOpen(false)} className="-m-1.5 rounded-full p-1.5 text-[#5A6E84] hover:bg-[#F2F5F9] hover:text-[#0D1B2A]" aria-label={t("tools.rcp.lead.close")}>
                <X size={16} aria-hidden />
              </button>
            </div>
            <ContactLinks items={items} />
            <label className="block">
              <span className="font-dm text-xs font-semibold text-[#3A4A5C]">{t("tools.rcp.lead.name")}</span>
              <input className={`${field} mt-1`} value={lead.name} maxLength={100} autoComplete="name" onChange={(e) => setLead({ ...lead, name: e.target.value })} />
            </label>
            <label className="block">
              <span className="font-dm text-xs font-semibold text-[#3A4A5C]">{t("tools.rcp.lead.contact")}</span>
              <input className={`${field} mt-1`} value={lead.contact} required maxLength={200} autoComplete="email" placeholder={t("tools.rcp.lead.contactPh")} onChange={(e) => setLead({ ...lead, contact: e.target.value })} />
            </label>
            <label className="block">
              <span className="font-dm text-xs font-semibold text-[#3A4A5C]">{t("tools.rcp.lead.message")}</span>
              <textarea className={`${field} mt-1 min-h-[72px] resize-none`} value={lead.message} maxLength={1000} onChange={(e) => setLead({ ...lead, message: e.target.value })} />
            </label>
            {/* Honeypot: hidden from people and screen readers. */}
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={lead.website} onChange={(e) => setLead({ ...lead, website: e.target.value })} />
            {leadError && <p className="font-dm text-xs text-red-700" role="alert">{leadError}</p>}
            <button type="submit" disabled={leadBusy} className="flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 font-dm text-sm font-semibold transition hover:opacity-90 disabled:opacity-60" style={{ background: bg, color: ink }}>
              {leadBusy ? <Loader2 size={15} className="animate-spin" aria-hidden /> : null} {t("tools.rcp.lead.send")}
            </button>
            <p className="font-dm text-[11px] leading-snug text-[#5A6E84]">{t("tools.rcp.lead.privacy", { name: businessName })}</p>
          </form>
        )}
      </div>

      <div className="border-t border-[#E6ECF3] bg-white px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 sm:px-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className={`flex items-end gap-2 rounded-[24px] border border-[#D2DCE8] bg-white py-1.5 pl-4 pr-1.5 transition focus-within:border-[#2251A3] focus-within:ring-2 focus-within:ring-[#2251A3]/15 ${blocked ? "opacity-60" : ""}`}
        >
          <label className="sr-only" htmlFor={`rcp-input-${publicId}`}>{t("tools.rcp.chat.placeholder")}</label>
          <textarea
            ref={box}
            id={`rcp-input-${publicId}`}
            rows={1}
            value={input}
            maxLength={MAX}
            disabled={!!blocked}
            enterKeyHint="send"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // Not while a Chinese or accented word is still being composed.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder={t("tools.rcp.chat.placeholder")}
            className="rcp-scroll block min-w-0 flex-1 resize-none self-center border-0 bg-transparent py-2 font-dm text-base leading-5 text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:outline-none focus:ring-0 sm:text-[15px]"
          />
          <button
            type="submit"
            disabled={busy || !input.trim() || !!blocked}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2251A3] focus-visible:ring-offset-2 disabled:opacity-30"
            style={{ background: bg, color: ink }}
            aria-label={t("tools.rcp.chat.send")}
          >
            {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <ArrowUp size={19} aria-hidden />}
          </button>
        </form>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 font-dm text-[11px] text-[#5A6E84]">
          {!leadOpen && !leadDone && !blocked ? (
            <button type="button" onClick={() => setLeadOpen(true)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B3A6B] hover:underline" data-testid="rcp-lead-open">
              <UserRound size={13} aria-hidden /> {t("tools.rcp.lead.open")}
            </button>
          ) : (
            <span />
          )}
          <span className="tabular-nums">{input.length > MAX - 80 ? `${input.length}/${MAX}` : remaining !== null && surface === "demo" ? t("tools.rcp.chat.remaining", { n: remaining }) : footer ?? t("tools.rcp.chat.aiNote")}</span>
        </div>
      </div>
    </div>
  );
}

function Bubble({ role, accent, ink, name, children }: { role: "user" | "assistant"; accent: string; ink: string; name: string; children: React.ReactNode }) {
  if (role === "user") {
    return (
      <div className="rcp-in flex justify-end">
        <div className="max-w-[82%] whitespace-pre-wrap rounded-[20px] rounded-br-md px-4 py-2.5 font-dm text-[15px] leading-relaxed [overflow-wrap:anywhere]" style={{ background: accent, color: ink }}>
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-end gap-2.5">
      <span aria-hidden className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full font-syne text-xs font-bold" style={{ background: accent, color: ink }}>
        {(name.trim()[0] ?? "?").toUpperCase()}
      </span>
      <div className="max-w-[82%] whitespace-pre-wrap rounded-[20px] rounded-bl-md bg-white px-4 py-2.5 font-dm text-[15px] leading-relaxed text-[#0D1B2A] shadow-[0_0_0_1px_rgba(13,27,42,0.06),0_2px_6px_-3px_rgba(13,27,42,0.12)] [overflow-wrap:anywhere]">
        {children}
      </div>
    </div>
  );
}
