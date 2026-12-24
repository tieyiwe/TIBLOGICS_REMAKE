"use client";

import { useState } from "react";
import { ChevronDown, Lightbulb, PencilLine, Plus, Trash2, Undo2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import type { Facts, Knowledge } from "@/lib/receptionist/knowledge";
import type { SettingsValue } from "./ManageControls";

// "What it knows": the assistant's knowledge base, section by section, each
// one the owner can correct in place. A changed section replaces the
// website's and survives a rebuild; "Use my website's version" puts it back.

const input =
  "w-full px-3.5 py-2.5 border border-[#D2DCE8] rounded-xl text-base sm:text-sm font-dm text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20 focus:border-[#2251A3] bg-white";
const chip =
  "inline-flex items-center gap-1.5 rounded-full border border-[#D2DCE8] bg-white px-3.5 py-1.5 font-dm text-xs font-semibold text-[#0D1B2A] transition hover:border-[#0B1726] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2251A3]";

type Key = "own" | "hours" | keyof Facts;
const ORDER: Key[] = ["own", "services", "hours", "contact", "locations", "offers", "process", "policies", "faqs", "topics", "highlights", "audience", "summary"];
/** What customers ask most: missing ones are pointed out at the top. */
const WANTED: Key[] = ["hours", "services", "prices" as Key, "booking" as Key, "policies"];

export default function KnowledgeEditor({ site, s, setS, pagesNote, rebuild }: {
  site: Knowledge;
  s: SettingsValue;
  setS: (v: SettingsValue) => void;
  pagesNote: string;
  rebuild: React.ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState<Key | null>(null);
  const [editing, setEditing] = useState<Key | null>(null);

  const now = { ...site, ...s.facts, hours: s.hoursOverride || site.hours } as Knowledge;
  const setFact = <K extends keyof Facts>(k: K, v: Facts[K]) => setS({ ...s, facts: { ...s.facts, [k]: v } });
  const changed = (k: Key) => (k === "own" ? s.extraFaqs.length > 0 : k === "hours" ? !!s.hoursOverride : s.facts[k] !== undefined);
  function restore(k: Key) {
    if (k === "hours") setS({ ...s, hoursOverride: "" });
    else if (k !== "own") {
      const facts = { ...s.facts };
      delete facts[k];
      setS({ ...s, facts });
    }
    setEditing(null);
  }
  function edit(k: Key) {
    setOpen(k);
    setEditing(k);
    if (k === "hours" && !s.hoursOverride) setS({ ...s, hoursOverride: site.hours });
  }

  const missing = WANTED.filter((k) => {
    if ((k as string) === "prices") return now.services.length > 0 && !now.services.some((x) => x.price);
    if ((k as string) === "booking") return !now.contact.bookingUrl;
    if (k === "hours") return !now.hours;
    return (now[k as "services" | "policies"] ?? []).length === 0;
  });
  const target = (k: Key): Key => ((k as string) === "prices" ? "services" : (k as string) === "booking" ? "contact" : k);

  const count = (k: Key): number | null => {
    if (k === "own") return s.extraFaqs.length;
    if (k === "contact") return Object.values(now.contact).filter(Boolean).length;
    const v = now[k as keyof Knowledge];
    return Array.isArray(v) ? v.length : null;
  };
  const empty = (k: Key) => (count(k) === null ? !now[k as "summary"] : count(k) === 0);

  return (
    <div data-testid="rcp-knowledge">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-lg">
          <h3 className="font-syne text-lg font-bold text-[#0D1B2A]">{t("tools.rcp.kb.title")}</h3>
          <p className="mt-1 font-dm text-sm leading-relaxed text-[#5A6E84]">{pagesNote} {t("tools.rcp.kb.body")}</p>
        </div>
        {rebuild}
      </div>

      {missing.length > 0 && (
        <div className="mt-6 rounded-2xl bg-[#FFF6EC] p-4 sm:p-5" data-testid="rcp-missing">
          <p className="flex items-center gap-2 font-dm text-sm font-semibold text-[#6B3F08]">
            <Lightbulb size={16} className="shrink-0" aria-hidden /> {t("tools.rcp.kb.missing")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {missing.map((k) => (
              <button key={k} type="button" onClick={() => edit(target(k))} className={chip}>
                <Plus size={13} aria-hidden /> {t(`tools.rcp.kb.m.${k}`)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 divide-y divide-[#E8EDF4] border-y border-[#E8EDF4]">
        {ORDER.map((k) => {
          const isOpen = open === k;
          const n = count(k);
          return (
            <div key={k} data-testid={`rcp-kb-${k}`}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                  setOpen(isOpen ? null : k);
                  setEditing(null);
                }}
                className="flex w-full items-center gap-3 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2251A3]"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-dm text-[15px] font-semibold text-[#0D1B2A]">{t(`tools.rcp.kb.s.${k}`)}</span>
                  {!isOpen && k === "own" && n === 0 && <span className="mt-0.5 block font-dm text-xs text-[#5A6E84]">{t("tools.rcp.manage.faqsHint")}</span>}
                </span>
                {changed(k) && k !== "own" && <span className="shrink-0 rounded-full bg-[#EBF0FA] px-2.5 py-1 font-dm text-[11px] font-semibold text-[#1B3A6B]">{t("tools.rcp.kb.edited")}</span>}
                <span className={`shrink-0 font-dm text-xs font-semibold tabular-nums ${empty(k) && k !== "own" ? "text-[#A35A0B]" : "text-[#5A6E84]"}`}>
                  {empty(k) ? (k === "own" ? "0" : t("tools.rcp.kb.empty")) : n ?? ""}
                </span>
                <ChevronDown size={18} className={`shrink-0 text-[#5A6E84] transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {isOpen && (
                <div className="pb-6">
                  {editing === k || k === "own" ? (
                    <>
                      <Fields k={k} now={now} s={s} setS={setS} setFact={setFact} />
                      {k !== "own" && (
                        <button type="button" onClick={() => restore(k)} className={`${chip} mt-4`}>
                          <Undo2 size={13} aria-hidden /> {t("tools.rcp.kb.restore")}
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <Read k={k} now={now} none={t("tools.rcp.k.none")} />
                      <button type="button" onClick={() => edit(k)} className={`${chip} mt-4`} data-testid={`rcp-edit-${k}`}>
                        <PencilLine size={13} aria-hidden /> {t("tools.rcp.kb.edit")}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Read({ k, now, none }: { k: Key; now: Knowledge; none: string }) {
  const body = "font-dm text-sm leading-relaxed text-[#3A4A5C] [overflow-wrap:anywhere]";
  if (k === "services" && now.services.length) {
    return (
      <ul className="space-y-3">
        {now.services.map((x, i) => (
          <li key={i} className="rounded-2xl bg-[#F6F8FB] p-4">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-dm text-sm font-semibold text-[#0D1B2A]"><span>{x.name}</span>{x.price && <span className="text-[#0E7C66]">{x.price}</span>}</p>
            {x.description && <p className={`mt-1 ${body}`}>{x.description}</p>}
          </li>
        ))}
      </ul>
    );
  }
  if ((k === "topics" && now.topics.length) || (k === "faqs" && now.faqs.length)) {
    const rows = k === "topics" ? now.topics.map((x) => [x.title, x.content]) : now.faqs.map((x) => [x.q, x.a]);
    return (
      <ul className="space-y-4">
        {rows.map(([a, b], i) => (
          <li key={i}><p className="font-dm text-sm font-semibold text-[#0D1B2A]">{a}</p><p className={`mt-1 ${body}`}>{b}</p></li>
        ))}
      </ul>
    );
  }
  const v = k === "contact" ? Object.values(now.contact).filter(Boolean) : (now[k as keyof Knowledge] as unknown);
  if (Array.isArray(v) && v.length) return <ul className="space-y-2">{v.map((x, i) => <li key={i} className={body}>{String(x)}</li>)}</ul>;
  return <p className={body}>{typeof v === "string" && v ? v : none}</p>;
}

function Fields({ k, now, s, setS, setFact }: {
  k: Key;
  now: Knowledge;
  s: SettingsValue;
  setS: (v: SettingsValue) => void;
  setFact: <K extends keyof Facts>(k: K, v: Facts[K]) => void;
}) {
  const t = useT();
  if (k === "own") {
    return <Rows rows={s.extraFaqs} max={20} fields={[["q", t("tools.rcp.manage.faqQ"), 200], ["a", t("tools.rcp.manage.faqA"), 800, true]]} add={t("tools.rcp.manage.faqAdd")} onChange={(v) => setS({ ...s, extraFaqs: v })} />;
  }
  if (k === "faqs") {
    return <Rows rows={now.faqs} max={30} fields={[["q", t("tools.rcp.manage.faqQ"), 200], ["a", t("tools.rcp.manage.faqA"), 800, true]]} add={t("tools.rcp.manage.faqAdd")} onChange={(v) => setFact("faqs", v)} />;
  }
  if (k === "services") {
    return <Rows rows={now.services} max={40} fields={[["name", t("tools.rcp.kb.f.name"), 120], ["price", t("tools.rcp.kb.f.price"), 120], ["description", t("tools.rcp.kb.f.desc"), 600, true]]} add={t("tools.rcp.kb.addService")} onChange={(v) => setFact("services", v)} />;
  }
  if (k === "topics") {
    return <Rows rows={now.topics} max={25} fields={[["title", t("tools.rcp.kb.f.title"), 120], ["content", t("tools.rcp.kb.f.content"), 1500, true]]} add={t("tools.rcp.kb.addTopic")} onChange={(v) => setFact("topics", v)} />;
  }
  if (k === "contact") {
    const c = now.contact;
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {(["phone", "email", "whatsapp", "bookingUrl"] as const).map((f) => (
          <label key={f} className="block">
            <span className="font-dm text-xs font-semibold text-[#3A4A5C]">{t(`tools.rcp.kb.f.${f}`)}</span>
            <input className={`${input} mt-1.5`} maxLength={f === "bookingUrl" ? 300 : f === "email" ? 120 : 40} value={c[f]} onChange={(e) => setFact("contact", { ...c, [f]: e.target.value })} />
          </label>
        ))}
      </div>
    );
  }
  if (k === "hours") {
    return <textarea className={`${input} min-h-[96px]`} maxLength={600} value={s.hoursOverride} placeholder={t("tools.rcp.manage.hoursPh")} aria-label={t("tools.rcp.kb.s.hours")} onChange={(e) => setS({ ...s, hoursOverride: e.target.value })} />;
  }
  if (k === "summary" || k === "audience" || k === "process") {
    return <textarea className={`${input} min-h-[130px]`} maxLength={{ summary: 1200, audience: 500, process: 900 }[k]} value={now[k]} aria-label={t(`tools.rcp.kb.s.${k}`)} onChange={(e) => setFact(k, e.target.value)} />;
  }
  const max = { locations: [200, 10], policies: [400, 15], highlights: [300, 12], offers: [300, 10] }[k];
  return <Lines rows={now[k]} max={max[1]} length={max[0]} add={t("tools.rcp.kb.addLine")} name={t(`tools.rcp.kb.s.${k}`)} onChange={(v) => setFact(k, v)} />;
}

const bin = "shrink-0 rounded-full p-2 text-[#5A6E84] hover:bg-white hover:text-red-700";

function Lines({ rows, max, length, add, name, onChange }: { rows: string[]; max: number; length: number; add: string; name: string; onChange: (v: string[]) => void }) {
  const t = useT();
  return (
    <div className="space-y-2">
      {rows.map((x, i) => (
        <div key={i} className="flex items-center gap-2 rounded-2xl bg-[#F6F8FB] p-2">
          <input className={input} value={x} maxLength={length} aria-label={`${name} ${i + 1}`} onChange={(e) => onChange(rows.map((y, j) => (j === i ? e.target.value : y)))} />
          <button type="button" className={bin} aria-label={t("tools.rcp.kb.remove")} onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 size={16} aria-hidden /></button>
        </div>
      ))}
      {rows.length < max && <button type="button" className={chip} onClick={() => onChange([...rows, ""])}><Plus size={13} aria-hidden /> {add}</button>}
    </div>
  );
}

function Rows<T extends object>({ rows, fields, max, add, onChange }: {
  rows: T[];
  fields: Array<[key: keyof T & string, label: string, max: number, long?: boolean]>;
  max: number;
  add: string;
  onChange: (v: T[]) => void;
}) {
  const t = useT();
  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={i} className="flex items-start gap-2 rounded-2xl bg-[#F6F8FB] p-3 sm:p-4">
          <div className="min-w-0 flex-1 space-y-2">
            {fields.map(([f, l, m, long]) => {
              const p = { className: `${input} ${long ? "min-h-[80px]" : ""}`, maxLength: m, value: String(r[f] ?? ""), placeholder: l, "aria-label": `${l} ${i + 1}` };
              const set = (v: string) => onChange(rows.map((y, j) => (j === i ? { ...y, [f]: v } : y)));
              return long ? <textarea key={f} {...p} onChange={(e) => set(e.target.value)} /> : <input key={f} {...p} onChange={(e) => set(e.target.value)} />;
            })}
          </div>
          <button type="button" className={bin} aria-label={t("tools.rcp.kb.remove")} onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 size={16} aria-hidden /></button>
        </div>
      ))}
      {rows.length < max && (
        <button type="button" className={chip} onClick={() => onChange([...rows, Object.fromEntries([["url", ""], ...fields.map(([f]) => [f, ""])]) as T])}>
          <Plus size={13} aria-hidden /> {add}
        </button>
      )}
    </div>
  );
}
