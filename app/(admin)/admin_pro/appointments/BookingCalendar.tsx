"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// The bookings as a calendar, Google Calendar style: each meeting shows the
// client's answer (solid = attending, outlined = awaiting, dashed = maybe,
// struck through = not attending or cancelled). Month grid on wide screens,
// a day-by-day agenda on phones.

export interface CalItem {
  id: string;
  date: string; // UTC midnight of the booked day
  timeSlot: string;
  firstName: string;
  lastName: string;
  serviceType: string;
  status: string;
  attendance?: "pending" | "yes" | "maybe" | "no";
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const minutes = (slot: string) => {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(slot.trim());
  return m ? ((Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(m[2]) : 0;
};

function chipClass(a: CalItem): string {
  if (a.status === "CANCELLED") return "border border-[var(--a-border)] bg-[var(--a-surface-2)] text-[var(--a-ink-3)] line-through";
  if (a.status === "COMPLETED") return "border border-[#c8ead6] bg-[var(--a-success-bg)] text-[var(--a-success)]";
  switch (a.attendance) {
    case "yes":
      return "border border-[var(--a-navy)] bg-[var(--a-navy)] text-white";
    case "maybe":
      return "border border-dashed border-[var(--a-navy)] bg-[#EEF2FB] text-[var(--a-navy)]";
    case "no":
      return "border border-red-300 bg-red-50 text-red-700 line-through";
    default:
      return "border border-[var(--a-navy)] bg-white text-[var(--a-navy)]";
  }
}
const mark = (a: CalItem) => (a.status === "CANCELLED" ? "⊘" : a.attendance === "yes" ? "✓" : a.attendance === "maybe" ? "?" : a.attendance === "no" ? "✕" : "…");

export default function BookingCalendar({ items, onOpen }: { items: CalItem[]; onOpen: (id: string) => void }) {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [showCancelled, setShowCancelled] = useState(false);
  const byDay = useMemo(() => {
    const m = new Map<string, CalItem[]>();
    for (const a of items) {
      if (!showCancelled && a.status === "CANCELLED") continue;
      const k = a.date.slice(0, 10);
      m.set(k, [...(m.get(k) ?? []), a]);
    }
    for (const list of m.values()) list.sort((x, y) => minutes(x.timeSlot) - minutes(y.timeSlot));
    return m;
  }, [items, showCancelled]);

  const first = new Date(month);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
  const today = ymd(new Date());
  const monthLabel = month.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const inMonth = [...byDay.entries()].filter(([k]) => k.startsWith(ymd(month).slice(0, 7))).sort(([a], [b]) => a.localeCompare(b));

  const chip = (a: CalItem, compact: boolean) => (
    <button
      key={a.id}
      type="button"
      onClick={() => onOpen(a.id)}
      data-testid="cal-event"
      data-attendance={a.attendance ?? "pending"}
      className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left font-dm ${compact ? "text-[11px]" : "text-[13px]"} ${chipClass(a)}`}
      title={`${a.timeSlot} ${a.firstName} ${a.lastName}`}
    >
      <span aria-hidden>{mark(a)}</span> {a.timeSlot.replace(":00", "")} {a.firstName} {a.lastName.charAt(0)}.
    </button>
  );

  return (
    <div className="rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-[var(--a-surface)] p-3 sm:p-4" data-testid="booking-calendar">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="rounded-md p-1.5 hover:bg-[var(--a-surface-2)]"><ChevronLeft size={18} /></button>
          <button type="button" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }} className="rounded-md border border-[var(--a-border)] px-2.5 py-1 font-dm text-xs font-semibold">Today</button>
          <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="rounded-md p-1.5 hover:bg-[var(--a-surface-2)]"><ChevronRight size={18} /></button>
          <h2 className="ml-2 font-syne text-lg font-bold text-[var(--a-ink)]" data-testid="cal-month">{monthLabel}</h2>
        </div>
        <label className="flex items-center gap-1.5 font-dm text-xs text-[var(--a-ink-2)]">
          <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} /> Show cancelled
        </label>
      </div>
      <div className="mb-3 flex flex-wrap gap-2 font-dm text-[11px] text-[var(--a-ink-3)]">
        {(
          [
            ["yes", "Attending"],
            ["maybe", "Maybe"],
            ["pending", "Awaiting answer"],
            ["no", "Not attending"],
          ] as const
        ).map(([k, l]) => (
          <span key={k} className={`rounded-md px-1.5 py-0.5 ${chipClass({ status: "CONFIRMED", attendance: k } as CalItem)}`}>
            {mark({ status: "CONFIRMED", attendance: k } as CalItem)} {l}
          </span>
        ))}
      </div>

      {/* Month grid (tablet and up) */}
      <div className="hidden sm:block">
        <div className="grid grid-cols-7 border-b border-[var(--a-border)] pb-1 text-center font-dm text-[11px] font-semibold uppercase text-[var(--a-ink-3)]">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((d) => {
            const k = ymd(d);
            const list = byDay.get(k) ?? [];
            const other = d.getMonth() !== month.getMonth();
            return (
              <div key={k} className={`min-h-24 border-b border-r border-[var(--a-border)] p-1 ${other ? "bg-[var(--a-surface-2)]/60" : ""}`} data-day={k}>
                <p className={`mb-1 font-dm text-[11px] font-semibold ${k === today ? "inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--a-orange)] text-white" : other ? "text-[var(--a-ink-3)]" : "text-[var(--a-ink-2)]"}`}>{d.getDate()}</p>
                <div className="space-y-0.5">
                  {list.slice(0, 4).map((a) => chip(a, true))}
                  {list.length > 4 && <p className="font-dm text-[10px] text-[var(--a-ink-3)]">+{list.length - 4} more</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Agenda (phones) */}
      <div className="space-y-3 sm:hidden" data-testid="cal-agenda">
        {inMonth.length === 0 ? (
          <p className="py-6 text-center font-dm text-sm text-[var(--a-ink-3)]">No meetings this month.</p>
        ) : (
          inMonth.map(([k, list]) => (
            <div key={k}>
              <p className={`mb-1 font-dm text-xs font-bold ${k === today ? "text-[var(--a-orange)]" : "text-[var(--a-ink-2)]"}`}>
                {new Date(`${k}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
              </p>
              <div className="space-y-1">{list.map((a) => chip(a, false))}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
