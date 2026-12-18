"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mail, MessageCircle, Phone, CalendarCheck, Send, UserRound, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// The receptionist's chat window: on our page (demo), on the owner's manage
// page, and inside the iframe on the customer's site (embed). Replies are
// shown as plain text (React escapes them); links come only from the
// business's validated contact details.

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

const field =
  "w-full rounded-xl border border-[#D2DCE8] bg-white px-3 py-2.5 font-dm text-base text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:border-[#2251A3] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20 sm:text-sm";

function ContactLinks({ c, external }: { c: ChatContact; external: boolean }) {
  const t = useT();
  const target = external ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const wa = c.whatsapp.replace(/[^\d]/g, "");
  const items = [
    c.bookingUrl && { href: c.bookingUrl, icon: CalendarCheck, label: t("tools.rcp.chat.book"), newTab: true },
    c.phone && { href: `tel:${c.phone.replace(/[^\d+]/g, "")}`, icon: Phone, label: c.phone, newTab: false },
    wa.length >= 6 && { href: `https://wa.me/${wa}`, icon: MessageCircle, label: "WhatsApp", newTab: true },
    c.email && { href: `mailto:${c.email}`, icon: Mail, label: c.email, newTab: false },
  ].filter(Boolean) as Array<{ href: string; icon: typeof Phone; label: string; newTab: boolean }>;
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <a
          key={i.href}
          href={i.href}
          {...(i.newTab ? { target: "_blank", rel: "noopener noreferrer" } : target)}
          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#D2DCE8] bg-white px-3 py-1.5 font-dm text-xs font-semibold text-[#1B3A6B] hover:border-[#1B3A6B]"
        >
          <i.icon size={13} aria-hidden className="shrink-0" />
          <span className="truncate">{i.label}</span>
        </a>
      ))}
    </div>
  );
}

export default function ReceptionistChat({
  publicId,
  surface,
  manageToken,
  lang,
  businessName,
  greeting,
  contact,
  className = "",
  fill = false,
  footer,
}: {
  publicId: string;
  surface: "demo" | "embed";
  /** The owner's manage token (manage page only): lets the owner try a live bot. */
  manageToken?: string;
  /** The chat window's language on a business's site (sent so replies and errors match). */
  lang?: string;
  businessName: string;
  greeting: string;
  contact: ChatContact;
  className?: string;
  /** Fill the parent's height (the iframe page) instead of a fixed card. */
  fill?: boolean;
  footer?: React.ReactNode;
}) {
  const t = useT();
  const [msgs, setMsgs] = useState<Msg[]>([]);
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
  const external = surface === "embed";

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, busy, leadOpen, leadDone, blocked]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim().slice(0, MAX);
    if (!text || busy || blocked) return;
    const next: Msg[] = [...msgs, { role: "user", content: text }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/receptionist/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bot: publicId, surface, messages: next.slice(-HISTORY), ...(manageToken ? { manage: manageToken } : {}), ...(lang ? { lang } : {}) }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && typeof d.reply === "string") {
        setMsgs([...next, { role: "assistant", content: d.reply }]);
        if (d.offerLead && !leadDone) setLeadOpen(true);
        if (typeof d.remaining === "number") setRemaining(d.remaining);
      } else if (d.code === "capped" || d.code === "unavailable" || d.code === "demo_limit") {
        setBlocked(d.error ?? t("tools.rcp.chat.capped"));
      } else {
        setError(d.error ?? t("tools.rcp.err.chatFailed"));
        setMsgs(msgs);
        setInput(text);
      }
    } catch {
      setError(t("tools.rcp.err.network"));
      setMsgs(msgs);
      setInput(text);
    } finally {
      setBusy(false);
    }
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
      } else setLeadError(d.error ?? t("tools.rcp.err.invalid"));
    } catch {
      setLeadError(t("tools.rcp.err.network"));
    } finally {
      setLeadBusy(false);
    }
  }

  return (
    <div
      className={`flex min-w-0 flex-col overflow-hidden bg-white ${fill ? "h-full" : "h-[min(560px,75vh)] rounded-2xl border border-[#D2DCE8]"} ${className}`}
      data-testid="rcp-chat"
    >
      <div className="flex items-center gap-3 border-b border-[#E3E9F2] bg-[#0D1B2A] px-4 py-3 text-white">
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F47C20] font-syne text-sm font-bold">
          {(businessName.trim()[0] ?? "?").toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-syne text-[15px] font-bold">{businessName}</p>
          <p className="font-dm text-xs text-white/70">{t("tools.rcp.chat.subtitle")}</p>
        </div>
      </div>

      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#F7F9FC] px-3 py-4 sm:px-4" aria-live="polite">
        <Bubble role="assistant">{greeting || t("tools.rcp.chat.defaultGreeting", { name: businessName })}</Bubble>
        {msgs.map((m, i) => (
          <Bubble key={i} role={m.role}>
            {m.content}
          </Bubble>
        ))}
        {busy && (
          <div className="flex items-center gap-2 px-1 font-dm text-xs text-[#7A8FA6]">
            <Loader2 size={14} className="animate-spin" aria-hidden /> {t("tools.rcp.chat.typing")}
          </div>
        )}

        {blocked && (
          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3" role="status">
            <p className="font-dm text-sm text-amber-900">{blocked}</p>
            <ContactLinks c={contact} external={external} />
          </div>
        )}

        {leadDone && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-3 font-dm text-sm text-green-800" role="status">
            {t("tools.rcp.lead.thanks", { name: businessName })}
          </div>
        )}

        {leadOpen && !leadDone && (
          <form onSubmit={sendLead} className="space-y-2.5 rounded-xl border border-[#D2DCE8] bg-white p-3" data-testid="rcp-lead-form">
            <div className="flex items-start justify-between gap-2">
              <p className="font-dm text-sm font-semibold text-[#0D1B2A]">{t("tools.rcp.lead.title")}</p>
              <button type="button" onClick={() => setLeadOpen(false)} className="-m-1 rounded p-1 text-[#7A8FA6] hover:text-[#0D1B2A]" aria-label={t("tools.rcp.lead.close")}>
                <X size={16} aria-hidden />
              </button>
            </div>
            <ContactLinks c={contact} external={external} />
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
              <textarea className={`${field} mt-1 min-h-[64px]`} value={lead.message} maxLength={1000} onChange={(e) => setLead({ ...lead, message: e.target.value })} />
            </label>
            {/* Honeypot: hidden from people and screen readers. */}
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={lead.website} onChange={(e) => setLead({ ...lead, website: e.target.value })} />
            {leadError && <p className="font-dm text-xs text-red-700" role="alert">{leadError}</p>}
            <p className="font-dm text-[11px] leading-snug text-[#7A8FA6]">{t("tools.rcp.lead.privacy", { name: businessName })}</p>
            <button type="submit" disabled={leadBusy} className="btn-primary w-full justify-center text-sm disabled:opacity-60">
              {leadBusy ? <Loader2 size={15} className="animate-spin" aria-hidden /> : null} {t("tools.rcp.lead.send")}
            </button>
          </form>
        )}
      </div>

      <div className="border-t border-[#E3E9F2] bg-white p-3">
        {error && <p className="mb-2 font-dm text-xs text-red-700" role="alert">{error}</p>}
        {!leadOpen && !leadDone && !blocked && (
          <button type="button" onClick={() => setLeadOpen(true)} className="mb-2 inline-flex items-center gap-1.5 font-dm text-xs font-semibold text-[#1B3A6B] hover:underline">
            <UserRound size={13} aria-hidden /> {t("tools.rcp.lead.open")}
          </button>
        )}
        <form onSubmit={send} className="flex items-end gap-2">
          <label className="sr-only" htmlFor={`rcp-input-${publicId}`}>{t("tools.rcp.chat.placeholder")}</label>
          <textarea
            id={`rcp-input-${publicId}`}
            rows={1}
            value={input}
            maxLength={MAX}
            disabled={!!blocked}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder={t("tools.rcp.chat.placeholder")}
            className={`${field} max-h-32 min-h-[44px] resize-none`}
          />
          <button type="submit" disabled={busy || !input.trim() || !!blocked} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F47C20] text-white disabled:opacity-50" aria-label={t("tools.rcp.chat.send")}>
            <Send size={18} aria-hidden />
          </button>
        </form>
        <div className="mt-1.5 flex items-center justify-between gap-2 font-dm text-[11px] text-[#7A8FA6]">
          <span>{input.length > MAX - 80 ? `${input.length}/${MAX}` : remaining !== null && surface === "demo" ? t("tools.rcp.chat.remaining", { n: remaining }) : t("tools.rcp.chat.aiNote")}</span>
          {footer}
        </div>
      </div>
    </div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 font-dm text-sm leading-relaxed ${
          mine ? "rounded-br-md bg-[#1B3A6B] text-white" : "rounded-bl-md border border-[#E3E9F2] bg-white text-[#0D1B2A]"
        }`}
      >
        {children}
      </p>
    </div>
  );
}
