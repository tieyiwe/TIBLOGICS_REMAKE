"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Users, Monitor, Smartphone, Tablet, Globe, TrendingUp, Eye, Loader2, RefreshCw, Radio, Zap, MapPin, MousePointerClick, ScanSearch } from "lucide-react";

interface LiveSession {
  sessionId: string;
  page: string;
  device: string;
  browser: string;
  os: string;
  origin: string;
  country: string | null;
  region: string | null;
  city: string | null;
  startedAt: string;
  lastSeen: string;
}

interface PageView {
  id: string;
  page: string;
  origin: string;
  source: string | null;
  device: string;
  browser: string;
  os: string;
  country: string | null;
  region: string | null;
  city: string | null;
  createdAt: string;
  /** Views of this page over the last 7 days. */
  views7d?: number;
}

interface Click {
  id: string;
  createdAt: string;
  page: string;
  label: string;
  kind: string;
  href: string | null;
  device: string | null;
  country: string | null;
  /** Clicks on this link or button over the last 7 days. */
  clicks7d?: number;
}

interface AnalyticsData {
  liveByPage?: { page: string; count: number }[];
  liveByCountry?: { country: string; count: number }[];
  liveCount: number;
  liveSessions: LiveSession[];
  recentViews: PageView[];
  topPages: { page: string; count: number }[];
  topOrigins: { origin: string; count: number }[];
  topCountries: { country: string; count: number }[];
  topFeatures: { feature: string; count: number }[];
  deviceBreakdown: { desktop: number; mobile: number; tablet: number; total: number };
  hourly: { hour: number; count: number }[];
  recentClicks?: Click[];
  errors?: string[];
  /** Only for staff with Scanner leads access. */
  scans?: { last24h: number; recent: Scan[] } | null;
  last24h?: {
    views: number;
    visitors: number;
    clicks: number;
    pages: Rank[];
    sources: Rank[];
    countries: Rank[];
    devices: Rank[];
  };
}
type Rank = { k: string; n: number };
type Scan = { id: string; createdAt: string; url: string; domain: string | null; tool: string; outcome: string; country: string | null; region: string | null; city: string | null; device: string | null; staff: boolean };
const TOOL_LABEL: Record<string, string> = { website: "Website scan", compare: "Competitor comparison", "agent-ready": "AI Agent Readiness", cyber: "Cyber scan", monitor: "Readiness Monitor" };
const OUTCOME_TONE: Record<string, string> = { ok: "text-[var(--a-success)]", paid: "text-[var(--a-success)]", error: "text-[var(--a-danger)]", invalid: "text-[var(--a-ink-3)]", limit: "text-[var(--a-warn)]" };

// "Toronto, Ontario, Canada" from what was recorded (country codes become names).
let regionNames: Intl.DisplayNames | null = null;
function countryName(code: string | null | undefined): string {
  if (!code || code === "??" || code === "XX") return "";
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}
/** "🇨🇦" for "CA". */
function flagOf(code: string | null | undefined): string {
  if (!code || !/^[A-Za-z]{2}$/.test(code) || /^(XX|ZZ)$/i.test(code)) return "";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}
/** "🇨🇦 Canada", or "Unknown". */
function country(code: string | null | undefined): string {
  const name = countryName(code);
  return name ? `${flagOf(code)} ${name}`.trim() : "Unknown";
}
function place(r: { city?: string | null; region?: string | null; country?: string | null }): string {
  const name = countryName(r.country);
  const rest = [r.city, r.region, name].filter(Boolean).join(", ");
  return rest ? `${flagOf(r.country)} ${rest}`.trim() : "Location unknown";
}
function stamp(d: string): string {
  return new Date(d).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });
}
function since(d: string): string {
  const m = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  return m < 1 ? "just arrived" : m < 60 ? `on site ${m} min` : `on site ${Math.floor(m / 60)} h ${m % 60} min`;
}

const DEVICE_ICONS: Record<string, React.ElementType> = {
  desktop: Monitor,
  mobile: Smartphone,
  tablet: Tablet,
};

// The live, visits and clicks lists: scroll inside, and drag the bottom-right
// corner down to show more rows (the page itself keeps scrolling normally).
const BOX = "divide-y divide-[var(--a-border)] h-72 min-h-[12rem] max-h-[85vh] overflow-y-auto resize-y";

function timeAgo(dateStr: string) {
  const s = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}


const card = "rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-[var(--a-surface)] shadow-[var(--a-shadow-card)]";
const nf = (n: number) => n.toLocaleString("en-US");

function Section({ title, icon: Icon, hint, right, children, testid, className = "" }: { title: string; icon: React.ElementType; hint?: string; right?: React.ReactNode; children: React.ReactNode; testid?: string; className?: string }) {
  return (
    <section className={`${card} overflow-hidden ${className}`} data-testid={testid}>
      <header className="flex flex-wrap items-center gap-2 border-b border-[var(--a-border)] px-5 py-3.5">
        <Icon size={15} className="text-[var(--a-blue)]" aria-hidden />
        <h2 className="font-syne text-sm font-bold text-[var(--a-ink)]">{title}</h2>
        {hint && <span className="font-dm text-xs text-[var(--a-ink-3)]">{hint}</span>}
        {right && <span className="ml-auto">{right}</span>}
      </header>
      {children}
    </section>
  );
}

function Stat({ label, value, sub, live, testid }: { label: string; value: React.ReactNode; sub?: React.ReactNode; live?: boolean; testid?: string }) {
  return (
    <div className={`${card} p-4`} data-testid={testid}>
      <p className="flex items-center gap-1.5 font-dm text-[11px] font-semibold uppercase tracking-[.08em] text-[var(--a-ink-3)]">
        {live && (
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-70 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#22C55E]" />
          </span>
        )}
        {label}
      </p>
      <p className="mt-1 font-syne text-[28px] font-extrabold leading-tight text-[var(--a-ink)]">{value}</p>
      {sub && <p className="mt-0.5 truncate font-dm text-xs text-[var(--a-ink-3)]">{sub}</p>}
    </div>
  );
}

/** A ranked list with a share bar: "Home  42%  ████". */
function Ranked({ rows, label, color = "var(--a-blue)", empty }: { rows: Array<{ k: string; n: number }>; label: (k: string) => React.ReactNode; color?: string; empty: string }) {
  const total = rows.reduce((t, r) => t + r.n, 0);
  if (!rows.length) return <p className="px-5 py-6 text-center font-dm text-xs text-[var(--a-ink-3)]">{empty}</p>;
  return (
    <ul className="space-y-2.5 px-5 py-4">
      {rows.map((r) => {
        const share = total ? Math.round((r.n / total) * 100) : 0;
        return (
          <li key={r.k}>
            <div className="flex items-baseline justify-between gap-3 font-dm text-sm">
              <span className="min-w-0 truncate text-[var(--a-ink-2)]" title={r.k}>{label(r.k)}</span>
              <span className="shrink-0 tabular-nums text-[var(--a-ink)]"><span className="font-semibold">{nf(r.n)}</span> <span className="text-xs text-[var(--a-ink-3)]">{share}%</span></span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--a-surface-2)]">
              <div className="h-full rounded-full" style={{ width: `${Math.max(2, share)}%`, background: color }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function HourlyChart({ data }: { data: { hour: number; count: number }[] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  const now = new Date().getUTCHours();
  return (
    <div className="px-5 py-4">
      <div className="flex h-28 items-end gap-1" role="img" aria-label="Page views per hour, last 24 hours">
        {data.map((d) => (
          <div key={d.hour} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t transition-all duration-500"
              style={{ height: `${Math.max(3, (d.count / max) * 100)}%`, backgroundColor: d.hour === now ? "#F47C20" : "#2251A3", opacity: d.hour === now ? 1 : 0.45 + (d.count / max) * 0.55 }}
              title={`${String(d.hour).padStart(2, "0")}:00 UTC: ${d.count} view${d.count === 1 ? "" : "s"}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-dm text-[10px] text-[var(--a-ink-3)]">
        <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00 UTC</span>
      </div>
    </div>
  );
}

export default function VisitorsClient() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/analytics/realtime", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as AnalyticsData;
      if (!json || !json.deviceBreakdown) throw new Error("bad data");
      setData(json);
      setLastUpdated(new Date());
    } catch {
      // keep what is shown
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Every minute while the tab is visible (paused in the background, so an
  // open tab left all day costs nothing), and at once on coming back.
  useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchData();
    }, 60_000);
    const onVisible = () => {
      if (!document.hidden) fetchData();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 size={20} className="animate-spin text-[var(--a-ink-3)]" />
      </div>
    );
  }
  if (!data) {
    return (
      <div className={`${card} mx-auto max-w-md p-6 text-center`} role="alert">
        <p className="font-dm text-sm text-[var(--a-ink-2)]">Visitor data could not load. It tries again every minute; you can also press Refresh.</p>
      </div>
    );
  }
  const d = data;
  const day = d.last24h;
  const topCountry = day?.countries[0];
  const pageLabel = (k: string) => (k === "/" ? "Home" : k);

  return (
    <div className="space-y-5">
      {/* Status line */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-dm text-xs text-[var(--a-ink-3)]">
        <span>Updates every minute while this page is open. Times are your local time; the hourly chart is UTC.</span>
        <span className="flex items-center gap-2">
          <span data-testid="visitors-updated">{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" })}` : "Loading…"}</span>
          <button type="button" onClick={() => void fetchData()} disabled={refreshing} className="inline-flex items-center gap-1 rounded-lg border border-[var(--a-border)] bg-[var(--a-surface)] px-2.5 py-1 font-semibold text-[var(--a-ink-2)] hover:bg-[var(--a-surface-2)] disabled:opacity-60" data-testid="visitors-refresh">
            <RefreshCw size={12} className={refreshing ? "animate-spin" : ""} aria-hidden /> Refresh
          </button>
        </span>
      </div>

      {d.errors && d.errors.length > 0 && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-dm text-sm text-amber-800" data-testid="visitors-errors">
          Some lists could not load ({d.errors.join(", ")}); the rest is current. The server log has the details.
        </p>
      )}

      {/* Headline numbers */}
      <div className={`grid grid-cols-2 gap-3 ${d.scans ? "lg:grid-cols-6" : "lg:grid-cols-5"}`}>
        <Stat live label="On the site now" value={nf(d.liveCount)} sub="active in the last 5 minutes" testid="stat-live" />
        <Stat label="Visitors, 24 h" value={nf(day?.visitors ?? 0)} sub="unique sessions" />
        <Stat label="Page views, 24 h" value={nf(day?.views ?? 0)} sub={day?.visitors ? `${(day.views / day.visitors).toFixed(1)} per visitor` : undefined} />
        <Stat label="Clicks, 24 h" value={nf(day?.clicks ?? 0)} sub="links and buttons" />
        {d.scans && <Stat label="Scans, 24 h" value={nf(d.scans.last24h)} sub="all scanners" testid="stat-scans" />}
        <Stat label="Top country, 24 h" value={<span className="text-[22px]">{topCountry ? country(topCountry.k) : "—"}</span>} sub={topCountry ? `${nf(topCountry.n)} visitor${topCountry.n === 1 ? "" : "s"}` : undefined} />
      </div>

      {/* Live now */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section title={`Live visitors (${d.liveCount})`} icon={Radio} hint="drag the bottom-right corner to see more" testid="live-section">
          <div className={BOX} data-testid="live-box">
            {d.liveSessions.length === 0 ? (
              <p className="px-5 py-10 text-center font-dm text-sm text-[var(--a-ink-3)]">Nobody on the site in the last 5 minutes.</p>
            ) : (
              d.liveSessions.map((s) => {
                const DevIcon = DEVICE_ICONS[s.device] ?? Monitor;
                return (
                  <div key={s.sessionId} className="flex items-start justify-between gap-3 px-5 py-3" data-testid="live-row">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-green-500" aria-hidden />
                      <div className="min-w-0">
                        <p className="truncate font-dm text-sm font-semibold text-[var(--a-ink)]">{pageLabel(s.page)}</p>
                        <p className="font-dm text-xs text-[var(--a-ink-2)]">{place(s)}</p>
                        <p className="font-dm text-xs text-[var(--a-ink-3)]">
                          <DevIcon size={10} className="mr-0.5 inline" aria-hidden />{s.os} · {s.browser} · from {s.origin || "direct"} · {since(s.startedAt)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-right font-dm text-[11px] text-[var(--a-ink-3)]" title={stamp(s.lastSeen)}>active {timeAgo(s.lastSeen)}</span>
                  </div>
                );
              })
            )}
          </div>
        </Section>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-1" data-testid="live-now">
          <Section title="Right now, by page" icon={TrendingUp}>
            <Ranked rows={(d.liveByPage ?? []).map((p) => ({ k: p.page, n: p.count }))} label={pageLabel} empty="Nobody on the site right now." />
          </Section>
          <Section title="Right now, by country" icon={Globe}>
            <Ranked rows={(d.liveByCountry ?? []).map((c) => ({ k: c.country, n: c.count }))} label={(k) => country(k === "??" ? null : k)} color="#0F6E56" empty="Nobody on the site right now." />
          </Section>
        </div>
      </div>

      {/* What people did */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Section title="Recent visits" icon={Users} hint="newest first" testid="visits-section">
          <div className={BOX} data-testid="visits-box">
            {d.recentViews.length === 0 ? (
              <p className="px-5 py-10 text-center font-dm text-sm text-[var(--a-ink-3)]">No visits recorded yet.</p>
            ) : (
              d.recentViews.slice(0, 40).map((v) => {
                const DevIcon = DEVICE_ICONS[v.device] ?? Monitor;
                return (
                  <div key={v.id} className="flex items-start justify-between gap-3 px-5 py-3" data-testid="visit-row">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <DevIcon size={13} className="mt-0.5 shrink-0 text-[var(--a-ink-3)]" aria-hidden />
                      <div className="min-w-0">
                        <p className="truncate font-dm text-sm font-semibold text-[var(--a-ink)]">{pageLabel(v.page)}</p>
                        <p className="font-dm text-xs text-[var(--a-ink-2)]">{place(v)}</p>
                        <p className="font-dm text-xs text-[var(--a-ink-3)]">{v.source ?? v.origin} · {v.browser} · {v.os}</p>
                        {v.views7d ? <p className="font-dm text-[11px] font-semibold text-[var(--a-blue)]" data-testid="visit-count">{nf(v.views7d)} view{v.views7d === 1 ? "" : "s"} of this page in 7 days</p> : null}
                      </div>
                    </div>
                    <span className="shrink-0 text-right font-dm text-[11px] text-[var(--a-ink-3)]">{stamp(v.createdAt)}<br />{timeAgo(v.createdAt)}</span>
                  </div>
                );
              })
            )}
          </div>
        </Section>
        <Section title="Links and buttons clicked" icon={MousePointerClick} hint={`latest ${d.recentClicks?.length ?? 0}`} testid="recent-clicks">
          <div className={BOX} data-testid="clicks-box">
            {!d.recentClicks?.length ? (
              <p className="px-5 py-10 text-center font-dm text-sm text-[var(--a-ink-3)]">No clicks recorded yet.</p>
            ) : (
              d.recentClicks.map((c) => (
                <div key={c.id} className="flex items-start justify-between gap-3 px-5 py-3" data-testid="click-row">
                  <div className="min-w-0">
                    <p className="break-words font-dm text-sm text-[var(--a-ink)]">
                      <span className="font-semibold">{c.label}</span> <span className="text-[var(--a-ink-3)]">({c.kind})</span>
                      {c.href ? <span className="text-[var(--a-ink-3)]"> → {c.href}</span> : null}
                    </p>
                    <p className="font-dm text-xs text-[var(--a-ink-3)]">
                      on {pageLabel(c.page)} · {c.device ?? "device unknown"} · {countryName(c.country) ? country(c.country) : "location unknown"}
                    </p>
                    {c.clicks7d ? <p className="font-dm text-[11px] font-semibold text-[#C2410C]" data-testid="click-count">Clicked {nf(c.clicks7d)} time{c.clicks7d === 1 ? "" : "s"} in 7 days</p> : null}
                  </div>
                  <span className="shrink-0 text-right font-dm text-[11px] text-[var(--a-ink-3)]">{stamp(c.createdAt)}<br />{timeAgo(c.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </Section>
      </div>

      {d.scans && (
        <Section
          title="Recent scans"
          icon={ScanSearch}
          hint="every scanner, newest first"
          testid="recent-scans"
          right={<Link href="/admin_pro/analytics/scans" className="font-dm text-xs font-semibold text-[var(--a-blue)] hover:underline">All scans, totals and filters →</Link>}
        >
          <div className={BOX} data-testid="scans-box">
            {d.scans.recent.length === 0 ? (
              <p className="px-5 py-10 text-center font-dm text-sm text-[var(--a-ink-3)]">No scans yet.</p>
            ) : (
              d.scans.recent.map((sc) => (
                <div key={sc.id} className="flex items-start justify-between gap-3 px-5 py-3" data-testid="scan-row">
                  <div className="min-w-0">
                    <p className="break-all font-dm text-sm font-semibold text-[var(--a-ink)]">{sc.domain ?? sc.url}</p>
                    <p className="font-dm text-xs text-[var(--a-ink-2)]">
                      {TOOL_LABEL[sc.tool] ?? sc.tool} · <span className={`font-semibold ${OUTCOME_TONE[sc.outcome] ?? "text-[var(--a-ink-2)]"}`}>{sc.outcome}</span>
                      {sc.staff ? " · by the team" : ""}
                    </p>
                    <p className="font-dm text-xs text-[var(--a-ink-3)]">{sc.country || sc.city ? place(sc) : sc.staff || sc.tool === "monitor" ? "No visitor (team or automatic)" : "Location unknown"}{sc.device ? ` · ${sc.device}` : ""}</p>
                  </div>
                  <span className="shrink-0 text-right font-dm text-[11px] text-[var(--a-ink-3)]">{stamp(sc.createdAt)}<br />{timeAgo(sc.createdAt)}</span>
                </div>
              ))
            )}
          </div>
        </Section>
      )}

      {/* The last 24 hours */}
      <Section title="Page views, last 24 hours" icon={Eye} hint="orange = the current hour; hover a bar for its count">
        <HourlyChart data={d.hourly} />
      </Section>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Section title="Top pages" icon={TrendingUp} hint="24 h, views">
          <Ranked rows={day?.pages ?? []} label={pageLabel} empty="No page views yet." />
        </Section>
        <Section title="Where visitors came from" icon={Globe} hint="24 h, visitors">
          <Ranked rows={day?.sources ?? []} label={(k) => (k === "direct" || k === "(direct)" ? "Direct" : k)} color="#F47C20" empty="No visitors yet." />
        </Section>
        <Section title="Countries" icon={MapPin} hint="24 h, visitors">
          <div data-testid="top-countries">
            <Ranked rows={day?.countries ?? []} label={(k) => <span data-testid="top-country">{country(k)}</span>} color="#0F6E56" empty="No location yet." />
          </div>
        </Section>
        <Section title="Devices" icon={Smartphone} hint="24 h, visitors">
          <Ranked rows={day?.devices ?? []} label={(k) => k.charAt(0).toUpperCase() + k.slice(1)} color="#7C3AED" empty="No visitors yet." />
        </Section>
      </div>

      <Section title="Features used" icon={Zap} hint="7 days">
        <Ranked rows={(d.topFeatures ?? []).map((f) => ({ k: f.feature, n: f.count }))} label={(k) => k.replace(/[_-]/g, " ")} color="#F47C20" empty="No feature use recorded yet." />
      </Section>
    </div>
  );
}
