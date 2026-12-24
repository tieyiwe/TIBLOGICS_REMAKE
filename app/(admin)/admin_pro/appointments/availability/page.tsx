"use client";
import { adminSave } from "@/lib/admin/save";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, Plus, Trash2, Check, AlertCircle, Copy, Bell, Send } from "lucide-react";

// Availability (what the public booking page offers, and nothing else):
//   - weekly hours: each day open or closed, with its own times
//   - dates with different hours (or closed): exceptions to the week
//   - days off (blocked dates, with a private reason)
//   - booking alerts (who gets the instant email) and the client reminders.
// Times are New York time, like the booking page shows them.

const DAYS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 0, label: "Sunday" },
];

/** Every half hour from 6:00 AM to 9:30 PM. */
const TIMES = Array.from({ length: 32 }, (_, i) => {
  const mins = 6 * 60 + i * 30;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
});
const order = (list: string[]) => [...list].sort((a, b) => TIMES.indexOf(a) - TIMES.indexOf(b));

interface BlockedDate {
  id: string;
  date: string;
  reason?: string | null;
}

function Toast({ msg, type }: { msg: string; type: "ok" | "err" }) {
  return (
    <div role="status" className={`flex items-center gap-2 text-sm font-dm px-3 py-2 rounded-[var(--a-radius-control)] mt-2 ${type === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`} data-testid="avail-toast">
      {type === "ok" ? <Check size={14} /> : <AlertCircle size={14} />}
      {msg}
    </div>
  );
}

const card = "bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-5 sm:p-6 space-y-4";
const inputCls = "w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2 text-sm font-dm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/20 focus:border-[var(--a-blue)]";

function TimeGrid({ value, onChange, testid }: { value: string[]; onChange: (v: string[]) => void; testid?: string }) {
  return (
    <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6" data-testid={testid}>
      {TIMES.map((t) => {
        const on = value.includes(t);
        return (
          <button
            key={t}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== t) : order([...value, t]))}
            className={`rounded-[var(--a-radius-control)] border py-1.5 font-dm text-[12px] font-medium transition-colors ${on ? "border-[var(--a-orange)] bg-[var(--a-orange-text)] text-white" : "border-[var(--a-border)] bg-white text-[var(--a-ink-2)] hover:border-[var(--a-orange)]"}`}
          >
            {t}
          </button>
        );
      })}
    </div>
  );
}

export default function AvailabilityPage() {
  const [week, setWeek] = useState<Record<string, string[]>>({});
  const [dates, setDates] = useState<Record<string, string[]>>({});
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [scheduleToast, setScheduleToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [saving, setSaving] = useState(false);

  const [exDate, setExDate] = useState("");
  const [exClosed, setExClosed] = useState(false);
  const [exTimes, setExTimes] = useState<string[]>([]);

  const [blocked, setBlocked] = useState<BlockedDate[]>([]);
  const [newDate, setNewDate] = useState("");
  const [newReason, setNewReason] = useState("");
  const [blockToast, setBlockToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [addingBlock, setAddingBlock] = useState(false);

  const [alertTo, setAlertTo] = useState("");
  const [rem24, setRem24] = useState(true);
  const [rem1, setRem1] = useState(true);
  const [alertToast, setAlertToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [savingAlerts, setSavingAlerts] = useState(false);

  // Load what is saved (the page used to show defaults and could overwrite the real schedule).
  useEffect(() => {
    Promise.all([
      fetch("/api/appointments/availability", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/appointments/blocked-dates?admin=1").then((r) => r.json()),
      fetch("/api/admin/booking-settings").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([a, b, s]) => {
        if (a?.week) setWeek(a.week);
        if (a?.dates) setDates(a.dates);
        if (b?.blocked) setBlocked(b.blocked);
        if (s?.alertTo) {
          setAlertTo(s.alertTo.join("\n"));
          setRem24(s.reminder24 !== false);
          setRem1(s.reminder1 !== false);
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  const setDay = (d: number, times: string[]) =>
    setWeek((w) => {
      const next = { ...w };
      if (times.length) next[String(d)] = order(times);
      else delete next[String(d)];
      return next;
    });

  async function saveSchedule(nextWeek = week, nextDates = dates) {
    setSaving(true);
    setScheduleToast(null);
    try {
      const res = await fetch("/api/appointments/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ week: nextWeek, dates: nextDates }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to save");
      setWeek(data.week);
      setDates(data.dates);
      setScheduleToast({ msg: "Saved. The booking page now offers exactly these times.", type: "ok" });
    } catch (e) {
      setScheduleToast({ msg: e instanceof Error ? e.message : "Failed to save", type: "err" });
    } finally {
      setSaving(false);
    }
  }

  async function addException() {
    if (!exDate || (!exClosed && exTimes.length === 0)) return;
    const next = { ...dates, [exDate]: exClosed ? [] : order(exTimes) };
    setExDate("");
    setExTimes([]);
    setExClosed(false);
    await saveSchedule(week, next);
  }

  async function removeException(k: string) {
    const next = { ...dates };
    delete next[k];
    await saveSchedule(week, next);
  }

  async function blockDate() {
    if (!newDate) return;
    setAddingBlock(true);
    setBlockToast(null);
    try {
      const res = await fetch("/api/appointments/blocked-dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: newDate, reason: newReason }),
      });
      const data = await res.json();
      if (res.ok && data.blocked) {
        setBlocked((prev) => [...prev, data.blocked].sort((a, b) => a.date.localeCompare(b.date)));
        setNewDate("");
        setNewReason("");
        setBlockToast({ msg: "Day off added.", type: "ok" });
      } else setBlockToast({ msg: "Failed to block date", type: "err" });
    } catch {
      setBlockToast({ msg: "Failed to block date", type: "err" });
    } finally {
      setAddingBlock(false);
    }
  }

  async function unblockDate(id: string) {
    const ok = await adminSave("/api/appointments/blocked-dates", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (ok) setBlocked((prev) => prev.filter((b) => b.id !== id));
  }

  const alertList = alertTo.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);

  async function saveAlerts() {
    setSavingAlerts(true);
    setAlertToast(null);
    try {
      const res = await fetch("/api/admin/booking-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertTo: alertList, reminder24: rem24, reminder1: rem1 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to save");
      setAlertTo(data.alertTo.join("\n"));
      setAlertToast({ msg: "Saved.", type: "ok" });
    } catch (e) {
      setAlertToast({ msg: e instanceof Error ? e.message : "Failed to save", type: "err" });
    } finally {
      setSavingAlerts(false);
    }
  }

  async function testAlert() {
    setAlertToast(null);
    const res = await fetch("/api/admin/booking-settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data = await res.json().catch(() => ({}));
    setAlertToast(res.ok ? { msg: `Test alert sent to ${data.sentTo.join(", ")}. Check your inbox (and spam).`, type: "ok" } : { msg: `The mail server refused it: ${data.error ?? "unknown error"}`, type: "err" });
  }

  const formatDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6 max-w-5xl" data-testid="availability-page">
      <div className="flex items-center gap-3">
        <Link href="/admin_pro/appointments" className="text-[var(--a-ink-3)] hover:text-[var(--a-navy)] transition-colors" aria-label="Back to appointments">
          <ChevronLeft size={20} />
        </Link>
        <div>
          <h1 className="font-syne font-bold text-[24px] leading-tight sm:text-[26px] text-[var(--a-ink)]">Availability</h1>
          <p className="font-dm text-sm text-[var(--a-ink-3)] mt-0.5">The booking page offers exactly the days and times you set here (New York time).</p>
        </div>
      </div>

      {/* Weekly hours */}
      <section className={card} data-testid="weekly-hours">
        <div>
          <span className="section-tag">Weekly hours</span>
          <h2 className="font-syne font-bold text-lg text-[var(--a-ink)] mt-1">Which days, and which times each day</h2>
        </div>
        {!loaded ? (
          <p className="font-dm text-sm text-[var(--a-ink-3)]">Loading…</p>
        ) : (
          <ul className="divide-y divide-[var(--a-border)]">
            {DAYS.map((d) => {
              const times = week[String(d.value)] ?? [];
              const open = times.length > 0;
              return (
                <li key={d.value} className="py-3" data-testid={`day-${d.value}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex w-36 items-center gap-2 font-dm text-sm font-semibold text-[var(--a-ink)]">
                      <input
                        type="checkbox"
                        checked={open}
                        onChange={(e) => {
                          setDay(d.value, e.target.checked ? ["9:00 AM", "10:00 AM", "11:00 AM", "2:00 PM", "3:00 PM", "4:00 PM"] : []);
                          if (e.target.checked) setEditing(d.value);
                        }}
                        data-testid={`day-open-${d.value}`}
                      />
                      {d.label}
                    </label>
                    <p className="min-w-0 flex-1 font-dm text-[13px] text-[var(--a-ink-2)]">{open ? times.join(" · ") : <span className="text-[var(--a-ink-3)]">Closed</span>}</p>
                    {open && (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setEditing(editing === d.value ? null : d.value)} className="font-dm text-xs font-semibold text-[var(--a-blue)] hover:underline" data-testid={`day-edit-${d.value}`}>
                          {editing === d.value ? "Done" : "Edit times"}
                        </button>
                        <button
                          type="button"
                          title="Use these times on every open day"
                          onClick={() => setWeek((w) => Object.fromEntries(Object.keys(w).map((k) => [k, times])))}
                          className="flex items-center gap-1 font-dm text-xs text-[var(--a-ink-3)] hover:text-[var(--a-ink)]"
                        >
                          <Copy size={12} /> Copy to open days
                        </button>
                      </div>
                    )}
                  </div>
                  {open && editing === d.value && (
                    <div className="mt-3">
                      <TimeGrid value={times} onChange={(v) => setDay(d.value, v)} testid={`day-times-${d.value}`} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <button
          type="button"
          onClick={() => saveSchedule()}
          disabled={saving || !loaded}
          className="w-full bg-[var(--a-navy)] hover:bg-[var(--a-blue)] text-white font-dm font-semibold text-sm py-2.5 rounded-[var(--a-radius-control)] transition-colors disabled:opacity-50"
          data-testid="save-week"
        >
          {saving ? "Saving…" : "Save weekly hours"}
        </button>
        {scheduleToast && <Toast msg={scheduleToast.msg} type={scheduleToast.type} />}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Date exceptions */}
        <section className={card} data-testid="date-exceptions">
          <div>
            <span className="section-tag">Specific dates</span>
            <h2 className="font-syne font-bold text-lg text-[var(--a-ink)] mt-1">Different hours on a date</h2>
            <p className="font-dm text-xs text-[var(--a-ink-3)] mt-1">Open a date that is normally closed, or change its times. These replace the weekly hours for that date.</p>
          </div>
          <input type="date" value={exDate} min={today} onChange={(e) => setExDate(e.target.value)} className={inputCls} data-testid="ex-date" aria-label="Date" />
          <label className="flex items-center gap-2 font-dm text-sm text-[var(--a-ink-2)]">
            <input type="checkbox" checked={exClosed} onChange={(e) => setExClosed(e.target.checked)} /> Closed that day
          </label>
          {!exClosed && <TimeGrid value={exTimes} onChange={setExTimes} testid="ex-times" />}
          <button
            type="button"
            onClick={addException}
            disabled={!exDate || (!exClosed && exTimes.length === 0) || saving}
            className="w-full flex items-center justify-center gap-2 bg-[var(--a-info-bg)] text-[var(--a-blue)] font-dm font-semibold text-sm py-2.5 rounded-[var(--a-radius-control)] disabled:opacity-40"
            data-testid="ex-add"
          >
            <Plus size={15} /> Save this date
          </button>
          <ul className="space-y-2" data-testid="ex-list">
            {Object.keys(dates).length === 0 ? (
              <p className="font-dm text-sm text-[var(--a-ink-3)] text-center py-2">No special dates.</p>
            ) : (
              Object.entries(dates).map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-2 rounded-[var(--a-radius-control)] border border-[var(--a-border)] px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-dm text-sm font-medium text-[var(--a-ink)]">{formatDate(k)}</p>
                    <p className="font-dm text-xs text-[var(--a-ink-3)]">{v.length ? v.join(" · ") : "Closed"}</p>
                  </div>
                  <button type="button" onClick={() => removeException(k)} className="p-1 text-[var(--a-ink-3)] hover:text-red-600" aria-label={`Remove ${k}`}>
                    <Trash2 size={15} />
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>

        {/* Days off */}
        <section className={card}>
          <div>
            <span className="section-tag">Days off</span>
            <h2 className="font-syne font-bold text-lg text-[var(--a-ink)] mt-1">Dates no one can book</h2>
            <p className="font-dm text-xs text-[var(--a-ink-3)] mt-1">The reason stays private.</p>
          </div>
          <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} min={today} className={inputCls} aria-label="Day off" />
          <input type="text" value={newReason} onChange={(e) => setNewReason(e.target.value)} placeholder="Reason (optional): holiday, travel…" className={inputCls} />
          <button
            type="button"
            onClick={blockDate}
            disabled={!newDate || addingBlock}
            className="w-full flex items-center justify-center gap-2 bg-red-50 hover:bg-red-100 text-red-600 font-dm font-semibold text-sm py-2.5 rounded-[var(--a-radius-control)] border border-red-100 transition-colors disabled:opacity-40"
          >
            <Plus size={15} /> Add day off
          </button>
          {blockToast && <Toast msg={blockToast.msg} type={blockToast.type} />}
          <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
            {blocked.length === 0 ? (
              <p className="font-dm text-sm text-[var(--a-ink-3)] text-center py-2">No days off.</p>
            ) : (
              blocked.map((b) => (
                <div key={b.id} className="flex items-center justify-between bg-red-50 border border-red-100 rounded-[var(--a-radius-control)] px-3 py-2.5">
                  <div>
                    <p className="font-dm text-sm font-medium text-[var(--a-ink)]">{formatDate(b.date)}</p>
                    {b.reason && <p className="font-dm text-xs text-[var(--a-ink-3)] mt-0.5">{b.reason}</p>}
                  </div>
                  <button type="button" onClick={() => unblockDate(b.id)} className="text-red-400 hover:text-red-600 transition-colors p-1" aria-label="Remove day off">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Alerts and reminders */}
      <section className={card} data-testid="booking-alerts">
        <div>
          <span className="section-tag">Alerts &amp; reminders</span>
          <h2 className="font-syne font-bold text-lg text-[var(--a-ink)] mt-1 flex items-center gap-2"><Bell size={18} /> Your booking alerts and the client reminders</h2>
        </div>
        <label className="block font-dm text-sm font-semibold text-[var(--a-ink-2)]">
          Email me at these addresses the moment someone books (one per line)
          <textarea value={alertTo} onChange={(e) => setAlertTo(e.target.value)} rows={3} className={`${inputCls} mt-1 font-normal`} data-testid="alert-to" />
        </label>
        <p className="font-dm text-xs text-[var(--a-ink-3)]">You also get an email when a client answers “Will you attend?”. A personal inbox (Gmail…) is the safest: mail sent from info@ to info@ is often filed away unseen.</p>
        <div className="space-y-1.5">
          <label className="flex items-center gap-2 font-dm text-sm text-[var(--a-ink-2)]">
            <input type="checkbox" checked={rem24} onChange={(e) => setRem24(e.target.checked)} data-testid="rem24" /> Remind the client 24 hours before
          </label>
          <label className="flex items-center gap-2 font-dm text-sm text-[var(--a-ink-2)]">
            <input type="checkbox" checked={rem1} onChange={(e) => setRem1(e.target.checked)} data-testid="rem1" /> Remind the client 1 hour before (with the join link)
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={saveAlerts} disabled={savingAlerts || alertList.length === 0} className="bg-[var(--a-navy)] hover:bg-[var(--a-blue)] text-white font-dm font-semibold text-sm px-4 py-2.5 rounded-[var(--a-radius-control)] disabled:opacity-50" data-testid="alerts-save">
            {savingAlerts ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={testAlert} className="flex items-center gap-1.5 border border-[var(--a-border)] font-dm font-semibold text-sm px-4 py-2.5 rounded-[var(--a-radius-control)] hover:bg-[var(--a-surface-2)]" data-testid="alerts-test">
            <Send size={14} /> Send me a test alert
          </button>
        </div>
        {alertToast && <Toast msg={alertToast.msg} type={alertToast.type} />}
      </section>
    </div>
  );
}
