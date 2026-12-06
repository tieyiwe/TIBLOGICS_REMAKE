"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, CalendarCheck, ChevronRight, Eye, EyeOff, GripVertical, Info, Inbox, LayoutGrid,
  Loader2, Plus, RefreshCw, RotateCcw, TrendingDown, TrendingUp, AlertTriangle, X,
} from "lucide-react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DashboardData, Layout, WidgetSize } from "@/lib/analytics/dashboard";

// The analytics dashboard: the viewer's widgets in their order and sizes.
// Customize: drag (or the arrows) to reorder, S/M/L to resize, hide, add from
// the list, reset. Saved to the viewer's admin account. Every widget opens its
// detailed page; rows and chart parts open a filtered view where one exists.

interface Def { id: string; title: string; hint: string; size: WidgetSize; href: string }
interface Range { key: string; from: string; to: string; days: number }

const BLUE = "#2251A3";
const ORANGE = "#F47C20";
const GREEN = "#16A34A";
const GRAY = "#94A3B8";
const PIE = [BLUE, ORANGE, GREEN, "#A855F7", GRAY];

const int = (n: number) => Math.round(n).toLocaleString("en-US");
const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: cents >= 100_000 ? 0 : 2 })}`;
const SPAN: Record<WidgetSize, string> = { s: "col-span-1", m: "col-span-2", l: "col-span-2 lg:col-span-4" };
const shortDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function Delta({ cur, prev, invert = false, suffix = "" }: { cur: number; prev: number; invert?: boolean; suffix?: string }) {
  if (cur === prev) return <span className="text-[var(--a-ink-3)]">no change</span>;
  if (!prev) return <span className="text-[var(--a-ink-3)]">new this period</span>;
  const p = Math.round(((cur - prev) / prev) * 100);
  const good = invert ? p < 0 : p > 0;
  const Icon = p > 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-0.5 font-semibold ${good ? "text-[var(--a-success)]" : "text-[var(--a-danger)]"}`} data-delta={p}>
      <Icon size={13} aria-hidden /> {Math.abs(p)}%{suffix}
    </span>
  );
}

export default function DashboardClient({ catalog, initialLayout, custom, initialData, range: initialRange }: {
  catalog: Def[];
  initialLayout: Layout;
  custom: boolean;
  initialData: DashboardData;
  range: Range;
}) {
  const router = useRouter();
  const byId = useMemo(() => new Map(catalog.map((d) => [d.id, d])), [catalog]);
  const [layout, setLayout] = useState<Layout>(initialLayout);
  const [isCustom, setIsCustom] = useState(custom);
  const [data, setData] = useState<DashboardData>(initialData);
  const [range, setRange] = useState<Range>(initialRange);
  const [compare, setCompare] = useState(true);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState<Date>(() => new Date());
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [drag, setDrag] = useState<string | null>(null);
  const [customFrom, setCustomFrom] = useState(initialRange.from);
  const [customTo, setCustomTo] = useState(initialRange.to);

  const rangeQs = range.key === "custom" ? `?from=${range.from}&to=${range.to}` : `?range=${range.key}`;
  const ids = layout.items.map((i) => i.id).join(",");

  const load = useCallback(
    async (qs: string, widgetIds: string) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/analytics/dashboard${qs}&w=${encodeURIComponent(widgetIds)}`, { cache: "no-store" });
        if (res.ok) {
          setData(await res.json());
          setUpdated(new Date());
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Refresh every minute while the tab is open (live visitors, new bookings).
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible" && !editing) void load(rangeQs, ids);
    }, 60_000);
    return () => clearInterval(t);
  }, [load, rangeQs, ids, editing]);

  function pickRange(key: string) {
    const next: Range = { ...range, key };
    setRange(next);
    const qs = `?range=${key}`;
    router.replace(`/admin_pro/analytics${qs}`, { scroll: false });
    void load(qs, ids);
  }
  function applyCustom() {
    if (!customFrom || !customTo) return;
    const next: Range = { key: "custom", from: customFrom, to: customTo, days: range.days };
    setRange(next);
    const qs = `?from=${customFrom}&to=${customTo}`;
    router.replace(`/admin_pro/analytics${qs}`, { scroll: false });
    void load(qs, ids);
  }

  // ── Layout editing (saved after each change) ──
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function commit(next: Layout, fetchNew = false) {
    setLayout(next);
    setIsCustom(true);
    setSaveState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const res = await fetch("/api/admin/analytics/dashboard/layout", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) }).catch(() => null);
      setSaveState(res?.ok ? "saved" : "error");
    }, 500);
    if (fetchNew) void load(rangeQs, next.items.map((i) => i.id).join(","));
  }
  const move = (id: string, by: number) => {
    const items = [...layout.items];
    const i = items.findIndex((x) => x.id === id);
    const j = Math.max(0, Math.min(items.length - 1, i + by));
    if (i < 0 || i === j) return;
    const [it] = items.splice(i, 1);
    items.splice(j, 0, it);
    commit({ items });
  };
  // Pointer dragging (mouse, touch and pen): the cards reorder live under the
  // pointer, and the new order is saved when it is released.
  const live = useRef<Layout | null>(null);
  function startDrag(e: React.PointerEvent, id: string) {
    if (!editing || (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    setDrag(id);
    live.current = layout;
    const onMove = (ev: PointerEvent) => {
      // Near the top or bottom of the window: scroll, to reach cards off screen.
      if (ev.clientY < 70) window.scrollBy(0, -24);
      else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 24);
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-widget]");
      const over = el?.dataset.widget;
      const cur = live.current;
      if (!over || !cur || over === id) return;
      const items = [...cur.items];
      const from = items.findIndex((x) => x.id === id);
      const to = items.findIndex((x) => x.id === over);
      if (from < 0 || to < 0) return;
      const [it] = items.splice(from, 1);
      items.splice(to, 0, it);
      live.current = { items };
      setLayout(live.current);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setDrag(null);
      if (live.current && live.current !== layout) commit(live.current);
      live.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }
  const resize = (id: string, size: WidgetSize) => commit({ items: layout.items.map((x) => (x.id === id ? { ...x, size } : x)) });
  const hide = (id: string) => commit({ items: layout.items.filter((x) => x.id !== id) });
  const add = (id: string) => commit({ items: [...layout.items, { id, size: byId.get(id)?.size ?? "m" }] }, true);
  async function reset() {
    const res = await fetch("/api/admin/analytics/dashboard/layout", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
    if (!res?.ok) return setSaveState("error");
    const { layout: def } = (await res.json()) as { layout: Layout };
    setLayout(def);
    setIsCustom(false);
    setSaveState("saved");
    void load(rangeQs, def.items.map((i) => i.id).join(","));
  }
  const hidden = catalog.filter((d) => !layout.items.some((i) => i.id === d.id));

  return (
    <div className="space-y-4" data-testid="analytics-dashboard">
      {/* Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <nav className="inline-flex rounded-[var(--a-radius-control)] border border-[var(--a-border)] bg-[var(--a-surface-2)] p-0.5" aria-label="Date range">
            {[["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["365", "12 months"]].map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => pickRange(k)}
                aria-pressed={range.key === k}
                data-range={k}
                className={`inline-flex h-8 items-center rounded-[8px] px-3 font-dm text-[13px] font-semibold ${range.key === k ? "bg-[var(--a-surface)] text-[var(--a-ink)] shadow-[0_1px_2px_rgba(13,27,42,.08)] ring-1 ring-[var(--a-border)]" : "text-[var(--a-ink-3)] hover:text-[var(--a-ink)]"}`}
              >
                {label}
              </button>
            ))}
          </nav>
          <form
            className="inline-flex items-center gap-1.5 font-dm text-xs text-[var(--a-ink-3)]"
            onSubmit={(e) => {
              e.preventDefault();
              applyCustom();
            }}
          >
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} aria-label="From" className="h-8 rounded-lg border border-[var(--a-border)] bg-[var(--a-surface)] px-2 text-[var(--a-ink)]" />
            <span>to</span>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} aria-label="To" className="h-8 rounded-lg border border-[var(--a-border)] bg-[var(--a-surface)] px-2 text-[var(--a-ink)]" />
            <button type="submit" className={`h-8 rounded-lg border px-2.5 font-semibold ${range.key === "custom" ? "border-[var(--a-blue)] text-[var(--a-blue)]" : "border-[var(--a-border)] text-[var(--a-ink-2)]"}`}>Apply</button>
          </form>
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-dm text-[13px] text-[var(--a-ink-2)]">
            <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="accent-[var(--a-blue)]" data-testid="compare-toggle" /> Compare with the period before
          </label>
        </div>
        <div className="flex items-center gap-2">
          <span className="whitespace-nowrap font-dm text-xs text-[var(--a-ink-3)]" aria-live="polite">
            {loading ? "Updating…" : `Updated ${updated.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`}
          </span>
          <button type="button" onClick={() => void load(rangeQs, ids)} className="inline-flex h-9 items-center gap-1.5 rounded-[var(--a-radius-control)] border border-[var(--a-border)] px-3 font-dm text-[13px] font-semibold text-[var(--a-ink-2)] hover:bg-[var(--a-surface-2)]" aria-label="Refresh">
            {loading ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />}
          </button>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            data-testid="customize"
            className={`inline-flex h-9 items-center gap-1.5 rounded-[var(--a-radius-control)] px-3.5 font-dm text-[13px] font-semibold ${editing ? "bg-[var(--a-blue)] text-white" : "border border-[var(--a-border)] text-[var(--a-ink)] hover:bg-[var(--a-surface-2)]"}`}
          >
            <LayoutGrid size={15} aria-hidden /> {editing ? "Done" : "Customize"}
          </button>
        </div>
      </div>

      {editing && (
        <div className="rounded-[var(--a-radius-card)] border border-dashed border-[var(--a-blue)]/50 bg-[var(--a-surface)] p-4" data-testid="customize-panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-dm text-sm text-[var(--a-ink-2)]">
              Drag a widget to move it (or use the arrows). <strong>S / M / L</strong> sets its width; the eye hides it. Saved automatically.
              <span className="ml-2 text-xs text-[var(--a-ink-3)]" data-testid="save-state">{saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : saveState === "error" ? "Could not save" : ""}</span>
            </p>
            <button type="button" onClick={() => void reset()} disabled={!isCustom} className="inline-flex items-center gap-1.5 font-dm text-[13px] font-semibold text-[var(--a-ink-2)] hover:text-[var(--a-ink)] disabled:opacity-40" data-testid="reset-layout">
              <RotateCcw size={14} aria-hidden /> Reset to the recommended layout
            </button>
          </div>
          {hidden.length > 0 && (
            <div className="mt-3">
              <p className="a-micro">Add a widget</p>
              <div className="mt-2 flex flex-wrap gap-2" data-testid="add-widgets">
                {hidden.map((d) => (
                  <button key={d.id} type="button" onClick={() => add(d.id)} title={d.hint} data-add={d.id} className="inline-flex items-center gap-1 rounded-full border border-[var(--a-border)] px-3 py-1.5 font-dm text-[13px] text-[var(--a-ink-2)] hover:border-[var(--a-blue)] hover:text-[var(--a-blue)]">
                    <Plus size={13} aria-hidden /> {d.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {data.errors.length > 0 && (
        <p className="rounded-lg bg-[var(--a-warning-bg,#FFF7ED)] px-3 py-2 font-dm text-xs text-[var(--a-ink-2)]">Could not load: {data.errors.join(", ")}. The rest is up to date.</p>
      )}

      {/* Widgets */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" data-testid="widgets">
        {layout.items.map((item, idx) => {
          const def = byId.get(item.id);
          if (!def) return null;
          // Analytics pages keep the date range; other admin pages open as they are.
          const href = def.href.startsWith("/admin_pro/analytics") ? `${def.href}${rangeQs}` : def.href;
          return (
            <section
              key={item.id}
              data-widget={item.id}
              data-size={item.size}
              onPointerDown={(e) => startDrag(e, item.id)}
              style={editing ? { touchAction: "none", cursor: drag === item.id ? "grabbing" : "grab" } : undefined}
              className={`${SPAN[item.size]} group relative flex min-w-0 flex-col rounded-[var(--a-radius-card)] border bg-[var(--a-surface)] shadow-[var(--a-shadow-card)] transition ${editing ? "border-dashed border-[var(--a-blue)]/50" : "border-[var(--a-border)] hover:border-[var(--a-border-strong)]"} ${drag === item.id ? "z-10 scale-[1.01] opacity-80 shadow-lg ring-2 ring-[var(--a-blue)]" : ""}`}
            >
              {editing && (
                <div className="flex items-center justify-between gap-1 border-b border-[var(--a-border)] bg-[var(--a-surface-2)] px-2 py-1.5" data-edit-bar>
                  <span className="flex cursor-grab items-center text-[var(--a-ink-3)]" aria-hidden><GripVertical size={16} /></span>
                  <div className="flex items-center gap-0.5">
                    <IconBtn label="Move earlier" onClick={() => move(item.id, -1)} disabled={idx === 0}><ArrowLeft size={14} /></IconBtn>
                    <IconBtn label="Move later" onClick={() => move(item.id, 1)} disabled={idx === layout.items.length - 1}><ArrowRight size={14} /></IconBtn>
                    {(["s", "m", "l"] as const).map((sz) => (
                      <button key={sz} type="button" onClick={() => resize(item.id, sz)} aria-pressed={item.size === sz} data-resize={sz} className={`h-6 w-6 rounded font-dm text-[11px] font-bold ${item.size === sz ? "bg-[var(--a-blue)] text-white" : "text-[var(--a-ink-3)] hover:bg-[var(--a-surface)]"}`} aria-label={`Size ${sz.toUpperCase()}`}>
                        {sz.toUpperCase()}
                      </button>
                    ))}
                    <IconBtn label="Hide" onClick={() => hide(item.id)} testid={`hide-${item.id}`}><EyeOff size={14} /></IconBtn>
                  </div>
                </div>
              )}
              {/* While customizing, the contents do not react: the whole card drags. */}
              <div className={editing ? "pointer-events-none select-none" : "contents"}>
                <Widget def={def} size={item.size} data={data} compare={compare} href={href} rangeQs={rangeQs} editing={editing} />
              </div>
            </section>
          );
        })}
      </div>
      {layout.items.length === 0 && (
        <p className="rounded-lg border border-dashed border-[var(--a-border)] p-6 text-center font-dm text-sm text-[var(--a-ink-3)]">
          No widgets. Open <strong>Customize</strong> to add some, or reset to the recommended layout.
        </p>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, disabled, children, testid }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode; testid?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} data-testid={testid} className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--a-ink-3)] hover:bg-[var(--a-surface)] hover:text-[var(--a-ink)] disabled:opacity-30">
      {children}
    </button>
  );
}

function Head({ def, href, editing }: { def: Def; href: string; editing: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2 px-4 pt-4">
      <div className="min-w-0">
        <h3 className="flex items-center gap-1.5 font-dm text-[14px] font-semibold text-[var(--a-ink)]">
          {def.title}
          <span title={def.hint} className="text-[var(--a-ink-3)]"><Info size={13} aria-label={def.hint} /></span>
        </h3>
      </div>
      {!editing && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-0.5 font-dm text-xs font-semibold text-[var(--a-blue)] hover:underline" data-details>
          Details <ChevronRight size={13} aria-hidden />
        </Link>
      )}
    </div>
  );
}

const Empty = ({ children = "No data in this period." }: { children?: ReactNode }) => <p className="px-4 pb-4 pt-2 font-dm text-sm text-[var(--a-ink-3)]">{children}</p>;

function Rows<T>({ rows, render }: { rows: T[]; render: (r: T, max: number) => ReactNode }) {
  return <ul className="space-y-1 px-2 pb-3 pt-2">{rows.map((r) => render(r, 0))}</ul>;
}

function BarRow({ href, label, sub, n, max, right, color = BLUE, testid }: { href: string; label: ReactNode; sub?: ReactNode; n: number; max: number; right?: ReactNode; color?: string; testid?: string }) {
  return (
    <li>
      <Link href={href} className="block rounded-lg px-2 py-1.5 hover:bg-[var(--a-surface-2)]" data-row={testid}>
        <div className="flex items-baseline justify-between gap-2 font-dm text-[13px]">
          <span className="min-w-0 truncate text-[var(--a-ink-2)]">{label}{sub ? <span className="ml-1 text-[var(--a-ink-3)]">{sub}</span> : null}</span>
          <span className="shrink-0 tabular-nums font-semibold text-[var(--a-ink)]">{int(n)} {right}</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--a-surface-2)]">
          <div className="h-full rounded-full" style={{ width: `${max ? Math.max(2, (n / max) * 100) : 0}%`, background: color }} />
        </div>
      </Link>
    </li>
  );
}

function Widget({ def, size, data, compare, href, rangeQs, editing }: { def: Def; size: WidgetSize; data: DashboardData; compare: boolean; href: string; rangeQs: string; editing: boolean }) {
  const A = "/admin_pro/analytics";
  const join = (base: string, extra: string) => `${base}${rangeQs}${extra ? `&${extra}` : ""}`;

  // ── Key numbers ──
  if (def.id.startsWith("kpi.")) {
    const k = data.kpis[def.id];
    const live = def.id === "kpi.live";
    const value = !k ? "–" : k.money ? usd(k.cur) : k.pct ? `${k.cur}%` : int(k.cur);
    const body = (
      <div className="flex h-full flex-col p-4" data-kpi={def.id}>
        <p className="flex items-center gap-1.5 a-micro leading-snug">
          {live && (
            <span className="relative flex h-2 w-2" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
            </span>
          )}
          {def.title}
        </p>
        <p className="mt-2 font-dm text-[26px] font-bold leading-none tracking-tight text-[var(--a-ink)] tabular-nums" data-value>{value}</p>
        <p className="mt-1.5 font-dm text-xs">
          {live ? <span className="text-[var(--a-ink-3)]">right now</span> : k && compare ? (
            <>
              <Delta cur={k.cur} prev={k.prev} /> {k.prev !== 0 && <span className="text-[var(--a-ink-3)]">vs {k.money ? usd(k.prev) : k.pct ? `${k.prev}%` : int(k.prev)}</span>}
            </>
          ) : <span className="text-[var(--a-ink-3)]">{def.hint}</span>}
        </p>
        {!editing && <ChevronRight size={15} className="absolute right-3 top-4 text-[var(--a-ink-3)] opacity-0 transition group-hover:opacity-100" aria-hidden />}
      </div>
    );
    return editing ? body : <Link href={href} className="block h-full rounded-[var(--a-radius-card)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--a-blue)]" title={def.hint}>{body}</Link>;
  }

  const head = <Head def={def} href={href} editing={editing} />;

  switch (def.id) {
    case "attention": {
      const items = data.attention ?? [];
      return (
        <>
          {head}
          {items.length === 0 ? <Empty>Nothing needs your attention: no big moves, goals on pace.</Empty> : (
            <ul className="grid gap-1.5 px-3 pb-3 pt-2 sm:grid-cols-2" data-testid="attention-list">
              {items.map((it, i) => {
                const Icon = it.tone === "good" ? TrendingUp : it.tone === "bad" ? TrendingDown : AlertTriangle;
                const tone = it.tone === "good" ? "bg-[var(--a-success-bg)] text-[var(--a-success)]" : it.tone === "bad" ? "bg-[var(--a-danger-bg)] text-[var(--a-danger)]" : "bg-[#FFF4E8] text-[#C2570C]";
                return (
                  <li key={i}>
                    <Link href={`${it.href}${rangeQs}`} className="flex items-start gap-2.5 rounded-lg px-2 py-2 hover:bg-[var(--a-surface-2)]">
                      <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon size={13} aria-hidden /></span>
                      <span className="font-dm text-[13px] leading-snug text-[var(--a-ink-2)]">{it.text}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      );
    }
    case "inbox": {
      const ib = data.inbox;
      return (
        <>
          <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-4">
            <h3 className="flex items-center gap-1.5 font-dm text-[14px] font-semibold text-[var(--a-ink)]"><Inbox size={15} className="text-[var(--a-blue)]" aria-hidden /> {def.title}</h3>
            <div className="flex flex-wrap items-center gap-2 font-dm text-xs">
              {ib?.pendingBookings != null && <Link href="/admin_pro/appointments" className="rounded-full bg-[#FFF4E8] px-2.5 py-1 font-semibold text-[#C2570C] hover:underline" data-testid="pending-bookings">{ib.pendingBookings} booking{ib.pendingBookings === 1 ? "" : "s"} to confirm</Link>}
              {ib?.newRequests != null && <Link href="/admin_pro/service-requests" className="rounded-full bg-[#EBF0FA] px-2.5 py-1 font-semibold text-[var(--a-blue)] hover:underline" data-testid="new-requests">{ib.newRequests} new request{ib.newRequests === 1 ? "" : "s"}</Link>}
            </div>
          </div>
          {!ib || ib.items.length === 0 ? <Empty>No bookings or requests yet.</Empty> : (
            <ul className="divide-y divide-[var(--a-border)] px-2 pb-2 pt-1" data-testid="inbox-list">
              {ib.items.map((it) => (
                <li key={`${it.kind}-${it.id}`}>
                  <Link href={editing ? "#" : it.href} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-[var(--a-surface-2)]" data-inbox={it.kind}>
                    <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${it.kind === "booking" ? "bg-[#E8F6EF] text-[var(--a-success)]" : "bg-[#EBF0FA] text-[var(--a-blue)]"}`}>
                      {it.kind === "booking" ? <CalendarCheck size={15} aria-hidden /> : <Inbox size={15} aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-dm text-[13.5px] font-semibold text-[var(--a-ink)]">{it.name || "—"}</span>
                      <span className="block truncate font-dm text-xs text-[var(--a-ink-3)]">
                        {it.kind === "booking" ? "Booking" : "Request"} · {it.what}{it.when ? ` · ${shortDay(it.when.slice(0, 10))}${it.when.length > 10 ? it.when.slice(10) : ""}` : ""}
                      </span>
                    </span>
                    <span className="hidden shrink-0 rounded-full bg-[var(--a-surface-2)] px-2 py-0.5 font-dm text-[11px] font-semibold uppercase tracking-wide text-[var(--a-ink-2)] sm:inline">{it.status.toLowerCase()}</span>
                    <span className="shrink-0 font-dm text-xs text-[var(--a-ink-3)]">{ago(it.at)}</span>
                    <ChevronRight size={15} className="shrink-0 text-[var(--a-ink-3)]" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      );
    }
    case "chart.traffic":
      return (
        <>
          {head}
          <TrafficChart points={data.traffic ?? []} compare={compare} />
        </>
      );
    case "chart.revenue": {
      const pts = data.revenue?.points ?? [];
      return (
        <>
          {head}
          {pts.length === 0 ? <Empty /> : (
            <div className="h-52 px-2 pb-3 pt-2" data-chart="revenue">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6EBF1" vertical={false} />
                  <XAxis dataKey="day" tickFormatter={shortDay} tick={{ fontSize: 11, fill: "#7A8FA6" }} tickLine={false} axisLine={false} minTickGap={16} />
                  <YAxis tickFormatter={(v: number) => usd(v)} tick={{ fontSize: 11, fill: "#7A8FA6" }} tickLine={false} axisLine={false} width={56} />
                  <Tooltip formatter={(v) => [usd(Number(v)), "Revenue"]} labelFormatter={(l) => shortDay(String(l))} cursor={{ fill: "rgba(34,81,163,0.06)" }} />
                  <Bar dataKey="cents" fill={GREEN} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      );
    }
    case "countries": {
      const rows = data.countries ?? [];
      const max = Math.max(1, ...rows.map((r) => r.sessions));
      const total = rows.reduce((n, r) => n + r.sessions, 0);
      return (
        <>
          {head}
          {rows.length === 0 ? <Empty /> : (
            <Rows rows={rows} render={(r) => <BarRow key={r.code} testid="country" href={join(`${A}/usage`, `country=${r.code}`)} label={<>{r.flag} {r.name}</>} n={r.sessions} max={max} right={<span className="font-normal text-[var(--a-ink-3)]">{total ? Math.round((r.sessions / total) * 100) : 0}%</span>} />} />
          )}
        </>
      );
    }
    case "features": {
      const rows = data.features ?? [];
      const max = Math.max(1, ...rows.map((r) => r.n));
      return (
        <>
          {head}
          {rows.length === 0 ? <Empty /> : (
            <Rows rows={rows} render={(r) => <BarRow key={r.key} testid="feature" href={join(`${A}/usage`, "")} label={r.label} n={r.n} max={max} color={ORANGE} right={compare ? <span className="text-xs"><Delta cur={r.n} prev={r.prev} /></span> : null} />} />
          )}
        </>
      );
    }
    case "sources": {
      const rows = data.sources ?? [];
      const max = Math.max(1, ...rows.map((r) => r.sessions));
      return (
        <>
          {head}
          {rows.length === 0 ? <Empty /> : (
            <Rows rows={rows} render={(r) => <BarRow key={r.source} testid="source" href={join(`${A}/acquisition`, `source=${encodeURIComponent(r.source)}`)} label={r.source} sub={r.conversions ? `· ${int(r.conversions)} conv.` : undefined} n={r.sessions} max={max} right={compare ? <span className="text-xs"><Delta cur={r.sessions} prev={r.prev} /></span> : null} />} />
          )}
        </>
      );
    }
    case "pages": {
      const rows = data.pages ?? [];
      const max = Math.max(1, ...rows.map((r) => r.views));
      return (
        <>
          {head}
          {rows.length === 0 ? <Empty /> : (
            <Rows rows={rows} render={(r) => <BarRow key={r.page} testid="page" href={join(`${A}/usage`, "")} label={r.page} n={r.views} max={max} right={compare ? <span className="text-xs"><Delta cur={r.views} prev={r.prev} /></span> : null} />} />
          )}
        </>
      );
    }
    case "buttons": {
      const rows = data.buttons ?? [];
      const max = Math.max(1, ...rows.map((r) => r.clicks));
      return (
        <>
          {head}
          {rows.length === 0 ? <Empty /> : <Rows rows={rows} render={(r) => <BarRow key={r.label} testid="button" href={join(`${A}/usage`, "")} label={r.label} sub={r.topPage ? `on ${r.topPage}` : undefined} n={r.clicks} max={max} color="#A855F7" />} />}
        </>
      );
    }
    case "devices": {
      const rows = (data.devices ?? []).filter((d) => d.sessions > 0);
      const total = rows.reduce((n, r) => n + r.sessions, 0);
      return (
        <>
          {head}
          {rows.length === 0 ? <Empty /> : (
            <div className="flex items-center gap-3 px-4 pb-4 pt-1">
              <div className="h-28 w-28 shrink-0" data-chart="devices">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={rows} dataKey="sessions" nameKey="key" innerRadius="58%" outerRadius="100%" paddingAngle={2} stroke="none">
                      {rows.map((r, i) => <Cell key={r.key} fill={PIE[i % PIE.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v, n) => [`${int(Number(v))} (${total ? Math.round((Number(v) / total) * 100) : 0}%)`, String(n)]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="min-w-0 space-y-1 font-dm text-[13px]">
                {rows.map((r, i) => (
                  <li key={r.key}>
                    <Link href={join(`${A}/usage`, `device=${r.key}`)} className="flex items-center gap-1.5 hover:underline">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE[i % PIE.length] }} aria-hidden />
                      <span className="capitalize text-[var(--a-ink-2)]">{r.key}</span>
                      <span className="font-semibold tabular-nums text-[var(--a-ink)]">{total ? Math.round((r.sessions / total) * 100) : 0}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      );
    }
    case "funnels": {
      const fns = data.funnels ?? [];
      return (
        <>
          {head}
          {fns.length === 0 ? <Empty /> : (
            <div className="space-y-3 px-4 pb-4 pt-2">
              {fns.slice(0, size === "l" ? 6 : 3).map((fn) => {
                const top = Math.max(1, fn.steps[0]?.n ?? 1);
                return (
                  <Link key={fn.key} href={join(`${A}/funnels`, "")} className="block rounded-lg p-1 hover:bg-[var(--a-surface-2)]" data-funnel={fn.key}>
                    <p className="font-dm text-[13px] font-semibold text-[var(--a-ink)]">{fn.label}</p>
                    <div className="mt-1.5 flex items-end gap-1">
                      {fn.steps.map((s, i) => (
                        <div key={i} className="min-w-0 flex-1" title={`${s.label}: ${int(s.n)}`}>
                          <div className="flex h-10 items-end rounded-t bg-[var(--a-surface-2)]">
                            <div className="w-full rounded-t" style={{ height: `${Math.max(4, (s.n / top) * 100)}%`, background: BLUE, opacity: 0.35 + 0.65 * (s.n / top) }} />
                          </div>
                          <p className="mt-0.5 truncate font-dm text-[10.5px] text-[var(--a-ink-3)]">{s.label}</p>
                          <p className="font-dm text-[11.5px] font-semibold tabular-nums text-[var(--a-ink)]">{int(s.n)}</p>
                        </div>
                      ))}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      );
    }
    case "goals": {
      const gs = data.goals ?? [];
      return (
        <>
          {head}
          {gs.length === 0 ? <Empty /> : (
            <ul className="space-y-3 px-4 pb-4 pt-2 font-dm text-[13px]">
              {gs.map((g) => {
                const share = g.target ? g.actual / g.target : 0;
                const onPace = g.target ? share >= g.pace : null;
                return (
                  <li key={g.label}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[var(--a-ink-2)]">{g.label}</span>
                      <span className="tabular-nums"><span className="font-semibold text-[var(--a-ink)]">{g.money ? usd(g.actual) : int(g.actual)}</span>{g.target != null && <span className="text-[var(--a-ink-3)]"> / {g.money ? usd(g.target) : int(g.target)}</span>}</span>
                    </div>
                    <div className="relative mt-1 h-2 overflow-hidden rounded-full bg-[var(--a-surface-2)]">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, share * 100)}%`, background: onPace === false ? ORANGE : GREEN }} />
                      {g.target != null && <div className="absolute top-0 h-full w-px bg-[var(--a-ink-3)]" style={{ left: `${g.pace * 100}%` }} />}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      );
    }
    case "engagement": {
      const rows = data.engagement ?? [];
      return (
        <>
          {head}
          {rows.length === 0 ? <Empty /> : (
            <div className="grid grid-cols-2 gap-2 px-4 pb-4 pt-2">
              {rows.map((r) => (
                <Link key={r.key} href={join(`${A}/engagement`, "")} className="rounded-lg bg-[var(--a-surface-2)] px-3 py-2.5 hover:ring-1 hover:ring-[var(--a-border-strong)]">
                  <p className="font-dm text-[11px] uppercase tracking-[.06em] text-[var(--a-ink-3)]">{r.label}</p>
                  <p className="mt-1 font-dm text-lg font-bold tabular-nums text-[var(--a-ink)]">{r.unit === "s" ? `${int(r.cur)}s` : r.unit === "%" ? `${r.cur}%` : r.cur}</p>
                  {compare && <p className="font-dm text-xs"><Delta cur={r.cur} prev={r.prev} invert={r.invert} /></p>}
                </Link>
              ))}
            </div>
          )}
        </>
      );
    }
    case "scores": {
      const rows = data.scores ?? [];
      return (
        <>
          {head}
          <div className="grid grid-cols-2 gap-3 px-4 pb-4 pt-2">
            {rows.map((r) => (
              <Link key={r.key} href={join(`${A}/scans`, r.key === "agent" ? "tool=agent-ready" : "tool=website")} className="rounded-lg bg-[var(--a-surface-2)] p-3 hover:ring-1 hover:ring-[var(--a-border-strong)]">
                <p className="font-dm text-[12px] font-semibold text-[var(--a-ink-2)]">{r.label}</p>
                <p className="mt-1 font-dm text-2xl font-bold tabular-nums text-[var(--a-ink)]">{r.average ?? "–"}<span className="text-sm font-normal text-[var(--a-ink-3)]"> avg</span></p>
                <p className="font-dm text-xs text-[var(--a-ink-3)]">{int(r.sites)} sites · {r.atLeast80}% at 80+</p>
              </Link>
            ))}
          </div>
        </>
      );
    }
  }
  return head;
}

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86_400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86_400)}d ago`;
}

function TrafficChart({ points, compare }: { points: NonNullable<DashboardData["traffic"]>; compare: boolean }) {
  const [show, setShow] = useState({ visitors: true, views: true });
  if (!points.length) return <Empty />;
  const totals = points.reduce((a, p) => ({ v: a.v + p.visitors, w: a.w + p.views, pv: a.pv + p.prevVisitors, pw: a.pw + p.prevViews }), { v: 0, w: 0, pv: 0, pw: 0 });
  const toggle = (k: "visitors" | "views") => setShow((s) => ({ ...s, [k]: !s[k] }));
  return (
    <div className="px-4 pb-4 pt-2" data-chart="traffic">
      <div className="flex flex-wrap gap-2">
        {([["visitors", "Visitors", BLUE, totals.v, totals.pv], ["views", "Page views", ORANGE, totals.w, totals.pw]] as const).map(([k, label, color, cur, prev]) => (
          <button key={k} type="button" onClick={() => toggle(k)} aria-pressed={show[k]} data-series={k} className={`rounded-lg border px-3 py-1.5 text-left transition ${show[k] ? "border-[var(--a-border-strong)] bg-[var(--a-surface)]" : "border-[var(--a-border)] opacity-50"}`}>
            <span className="flex items-center gap-1.5 font-dm text-xs text-[var(--a-ink-3)]">
              <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden /> {label} {show[k] ? <Eye size={12} aria-hidden /> : <EyeOff size={12} aria-hidden />}
            </span>
            <span className="font-dm text-lg font-bold tabular-nums text-[var(--a-ink)]">{int(cur)}</span>{" "}
            {compare && <span className="font-dm text-xs"><Delta cur={cur} prev={prev} /></span>}
          </button>
        ))}
      </div>
      <div className="mt-3 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points}>
            <defs>
              <linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={BLUE} stopOpacity={0.25} /><stop offset="100%" stopColor={BLUE} stopOpacity={0} /></linearGradient>
              <linearGradient id="gw" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={ORANGE} stopOpacity={0.18} /><stop offset="100%" stopColor={ORANGE} stopOpacity={0} /></linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E6EBF1" vertical={false} />
            <XAxis dataKey="day" tickFormatter={shortDay} tick={{ fontSize: 11, fill: "#7A8FA6" }} tickLine={false} axisLine={false} minTickGap={20} />
            <YAxis tick={{ fontSize: 11, fill: "#7A8FA6" }} tickLine={false} axisLine={false} width={36} allowDecimals={false} />
            <Tooltip
              labelFormatter={(l) => shortDay(String(l))}
              formatter={(v, name) => [int(Number(v)), ({ visitors: "Visitors", views: "Page views", prevVisitors: "Visitors (period before)", prevViews: "Page views (period before)" } as Record<string, string>)[String(name)] ?? String(name)]}
            />
            {show.views && <Area type="monotone" dataKey="views" stroke={ORANGE} strokeWidth={2} fill="url(#gw)" />}
            {show.visitors && <Area type="monotone" dataKey="visitors" stroke={BLUE} strokeWidth={2.5} fill="url(#gv)" />}
            {compare && show.views && <Line type="monotone" dataKey="prevViews" stroke={ORANGE} strokeDasharray="4 4" strokeOpacity={0.6} dot={false} />}
            {compare && show.visitors && <Line type="monotone" dataKey="prevVisitors" stroke={BLUE} strokeDasharray="4 4" strokeOpacity={0.6} dot={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {compare && <p className="mt-1 font-dm text-[11px] text-[var(--a-ink-3)]">Dashed lines: the period before.</p>}
    </div>
  );
}
