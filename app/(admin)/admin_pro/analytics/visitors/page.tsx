"use client";

import { useState, useEffect, useCallback } from "react";
import { Users, Monitor, Smartphone, Tablet, Globe, TrendingUp, Eye, Loader2, RefreshCw, Radio, Zap, MapPin } from "lucide-react";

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
}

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

function DevicePct({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  const Icon = DEVICE_ICONS[label.toLowerCase()] ?? Monitor;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-dm text-xs text-[var(--a-ink-2)]">
          <Icon size={12} /> {label}
        </span>
        <span className="font-dm text-xs font-semibold text-[var(--a-ink)]">{pct}%</span>
      </div>
      <div className="h-2 bg-[#E8EFF8] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <span className="font-dm text-[11px] text-[var(--a-ink-3)]">{count} sessions</span>
    </div>
  );
}

function HourlyChart({ data }: { data: { hour: number; count: number }[] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  const now = new Date().getUTCHours();
  return (
    <div className="flex items-end gap-1 h-20">
      {data.map((d) => (
        <div key={d.hour} className="flex-1 flex flex-col items-center gap-0.5">
          <div
            className="w-full rounded-t transition-all duration-500"
            style={{
              height: `${Math.max(4, (d.count / max) * 72)}px`,
              backgroundColor: d.hour === now ? "#F47C20" : "#2251A3",
              opacity: d.hour === now ? 1 : 0.5 + (d.count / max) * 0.5,
            }}
          />
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/analytics/realtime", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as AnalyticsData;
      if (!json || !json.deviceBreakdown) throw new Error("bad data");
      setData(json);
      setLastUpdated(new Date());
    } catch {
      // keep existing data
    } finally {
      setLoading(false);
    }
  }, []);

  // Each poll runs four queries. Left open all day at 60s that was ~5,700
  // queries a day per open tab, most of them while nobody was looking at the
  // screen. Poll less often, and not at all while the tab is hidden — with a
  // refresh on return so the numbers are still current when you look back.
  useEffect(() => {
    fetchData();
    // Every minute while the tab is visible (paused in the background, so an
    // open tab left all day costs nothing), and at once on coming back.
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
      <div className="mx-auto max-w-md rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-[var(--a-surface)] p-6 text-center" role="alert">
        <p className="font-dm text-sm text-[var(--a-ink-2)]">Visitor data could not load. It refreshes on its own; you can also reload the page.</p>
      </div>
    );
  }
  const d = data;
  const total = d.deviceBreakdown.total || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-syne font-bold text-[24px] leading-tight text-[var(--a-ink)] sm:text-[26px]">Visitor Analytics</h1>
          <p className="font-dm text-sm text-[var(--a-ink-3)] mt-0.5">
            Who is on the site now, recent visits and clicked links, with time and location · updates every minute on its own
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-dm text-[var(--a-ink-3)]">
          <span data-testid="visitors-updated">{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" })}` : "Loading…"}</span>
          <button type="button" onClick={() => void fetchData()} className="inline-flex items-center gap-1 rounded-lg border border-[var(--a-border)] px-2 py-1 font-semibold text-[var(--a-ink-2)] hover:bg-[var(--a-surface-2)]" data-testid="visitors-refresh">
            <RefreshCw size={12} aria-hidden /> Refresh
          </button>
        </div>
      </div>

      {d.errors && d.errors.length > 0 && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-dm text-sm text-amber-800" data-testid="visitors-errors">
          Some lists could not load ({d.errors.join(", ")}); the rest is current. The server log has the details.
        </p>
      )}

      {/* Live count hero */}
      <div className="bg-gradient-to-br from-[#1B3A6B] to-[#2251A3] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-6 flex items-center gap-6">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-4 h-4 rounded-full bg-green-400" />
            <div className="absolute inset-0 w-4 h-4 rounded-full bg-green-400 animate-ping opacity-60" />
          </div>
          <div>
            <p className="font-dm text-white/70 text-sm">Live on site right now</p>
            <p className="font-syne font-extrabold text-5xl text-white leading-none mt-1">
              {d.liveCount}
            </p>
          </div>
        </div>
        <div className="ml-auto flex gap-4 flex-wrap">
          {[
            { label: "Last 100 sessions", value: d.deviceBreakdown.total },
            { label: "Top page", value: !d.topPages[0] ? "—" : d.topPages[0].page === "/" ? "Home" : d.topPages[0].page.length > 22 ? `…${d.topPages[0].page.slice(-21)}` : d.topPages[0].page },
            { label: "Top origin", value: d.topOrigins[0]?.origin || "direct" },
          ].map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="font-syne font-bold text-xl text-white">{stat.value}</p>
              <p className="font-dm text-white/50 text-xs mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Device breakdown */}
        <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Monitor size={15} className="text-[var(--a-blue)]" />
            <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">Device Types</h2>
          </div>
          <div className="space-y-4">
            <DevicePct label="Desktop" count={d.deviceBreakdown.desktop} total={total} color="#2251A3" />
            <DevicePct label="Mobile" count={d.deviceBreakdown.mobile} total={total} color="#F47C20" />
            <DevicePct label="Tablet" count={d.deviceBreakdown.tablet} total={total} color="#0F6E56" />
          </div>
        </div>

        {/* Top origins */}
        <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Globe size={15} className="text-[var(--a-blue)]" />
            <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">Traffic Sources</h2>
          </div>
          <div className="space-y-2.5">
            {d.topOrigins.length === 0 ? (
              <p className="font-dm text-xs text-[var(--a-ink-3)]">No data yet</p>
            ) : (
              d.topOrigins.map((o) => (
                <div key={o.origin} className="flex items-center justify-between">
                  <span className="font-dm text-sm text-[var(--a-ink-2)] capitalize truncate max-w-[70%]">{o.origin}</span>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 bg-[#E8EFF8] rounded-full overflow-hidden w-16">
                      <div
                        className="h-full bg-[#2251A3] rounded-full"
                        style={{ width: `${Math.min(100, (o.count / (d.topOrigins[0]?.count ?? 1)) * 100)}%` }}
                      />
                    </div>
                    <span className="font-dm text-xs font-semibold text-[var(--a-ink)] w-6 text-right">{o.count}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Top pages */}
        <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={15} className="text-[var(--a-blue)]" />
            <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">Top Pages</h2>
          </div>
          <div className="space-y-2.5">
            {d.topPages.length === 0 ? (
              <p className="font-dm text-xs text-[var(--a-ink-3)]">No data yet</p>
            ) : (
              d.topPages.map((p) => (
                <div key={p.page} className="flex items-center justify-between">
                  <span className="font-dm text-sm text-[var(--a-ink-2)] truncate max-w-[70%]">
                    {p.page === "/" ? "Home" : p.page}
                  </span>
                  <span className="font-dm text-xs font-semibold text-[var(--a-ink)]">{p.count}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Right now: visitors in the last 5 minutes by page and by country */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" data-testid="live-now">
        {([
          ["Right now, by page", (d.liveByPage ?? []).map((p) => ({ k: p.page === "/" ? "Home" : p.page, n: p.count }))],
          ["Right now, by country", (d.liveByCountry ?? []).map((c) => ({ k: country(c.country === "??" ? null : c.country), n: c.count }))],
        ] as const).map(([title, rows]) => (
          <div key={title} className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-5">
            <div className="flex items-center gap-2 mb-4">
              <Radio size={15} className="text-[#16a34a]" />
              <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">{title}</h2>
            </div>
            {rows.length === 0 ? (
              <p className="font-dm text-xs text-[var(--a-ink-3)]">Nobody on the site in the last 5 minutes.</p>
            ) : (
              <ul className="space-y-2">
                {rows.map((r) => (
                  <li key={r.k} className="flex items-center justify-between gap-3">
                    <span className="font-dm text-sm text-[var(--a-ink-2)] truncate">{r.k}</span>
                    <span className="font-dm text-xs font-semibold text-[var(--a-ink)] tabular-nums">{r.n}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {/* Country + Feature tracking */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Countries */}
        <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-5">
          <div className="flex items-center gap-2 mb-4">
            <MapPin size={15} className="text-[var(--a-blue)]" />
            <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">Top Countries</h2>
          </div>
          <div className="space-y-2.5">
            {(!d.topCountries || d.topCountries.length === 0) ? (
              <p className="font-dm text-xs text-[var(--a-ink-3)]">No location data yet — requires Cloudflare or Vercel hosting headers</p>
            ) : (
              d.topCountries.map((c) => (
                <div key={c.country} className="flex items-center justify-between">
                  <span className="font-dm text-sm text-[var(--a-ink-2)]" data-testid="top-country">{country(c.country)}</span>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 bg-[#E8EFF8] rounded-full overflow-hidden w-16">
                      <div className="h-full bg-[#0F6E56] rounded-full" style={{ width: `${Math.min(100, (c.count / (d.topCountries[0]?.count ?? 1)) * 100)}%` }} />
                    </div>
                    <span className="font-dm text-xs font-semibold text-[var(--a-ink)] w-6 text-right">{c.count}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Top Features / Buttons Clicked */}
        <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Zap size={15} className="text-[#F47C20]" />
            <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">Top Features Used <span className="text-[var(--a-ink-3)] font-normal text-xs">(7 days)</span></h2>
          </div>
          <div className="space-y-2.5">
            {(!d.topFeatures || d.topFeatures.length === 0) ? (
              <p className="font-dm text-xs text-[var(--a-ink-3)]">No feature clicks tracked yet. Add data-track=&quot;feature-name&quot; to buttons.</p>
            ) : (
              d.topFeatures.map((f) => (
                <div key={f.feature} className="flex items-center justify-between">
                  <span className="font-dm text-sm text-[var(--a-ink-2)] truncate max-w-[70%] capitalize">{f.feature.replace(/_/g, " ")}</span>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 bg-[#E8EFF8] rounded-full overflow-hidden w-16">
                      <div className="h-full bg-[#F47C20] rounded-full" style={{ width: `${Math.min(100, (f.count / (d.topFeatures[0]?.count ?? 1)) * 100)}%` }} />
                    </div>
                    <span className="font-dm text-xs font-semibold text-[var(--a-ink)] w-6 text-right">{f.count}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Hourly chart */}
      <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Eye size={15} className="text-[var(--a-blue)]" />
            <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">Pageviews, last 24h (hours in UTC)</h2>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-dm text-[var(--a-ink-3)]">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#F47C20] inline-block" /> Current hour</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#2251A3]/50 inline-block" /> Past hours</span>
          </div>
        </div>
        <HourlyChart data={d.hourly} />
        <div className="flex justify-between mt-1.5">
          <span className="font-dm text-[10px] text-[var(--a-ink-3)]">12am</span>
          <span className="font-dm text-[10px] text-[var(--a-ink-3)]">6am</span>
          <span className="font-dm text-[10px] text-[var(--a-ink-3)]">12pm</span>
          <span className="font-dm text-[10px] text-[var(--a-ink-3)]">6pm</span>
          <span className="font-dm text-[10px] text-[var(--a-ink-3)]">11pm</span>
        </div>
      </div>

      <p className="font-dm text-xs text-[var(--a-ink-3)]">Tip: drag the bottom-right corner of a list to make it taller.</p>
      {/* Live sessions + recent views */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live sessions */}
        <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[var(--a-border)]">
            <Radio size={14} className="text-green-500" />
            <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">Live Sessions ({d.liveCount})</h2>
          </div>
          <div className={BOX} data-testid="live-box">
            {d.liveSessions.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="font-dm text-xs text-[var(--a-ink-3)]">No active visitors right now</p>
              </div>
            ) : (
              d.liveSessions.map((s) => {
                const DevIcon = DEVICE_ICONS[s.device] ?? Monitor;
                return (
                  <div key={s.sessionId} className="px-5 py-3 flex items-start justify-between gap-2" data-testid="live-row">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-1.5 w-2 h-2 rounded-full bg-green-400 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="font-dm text-sm text-[var(--a-ink)] truncate">{s.page === "/" ? "Home" : s.page}</p>
                        <p className="font-dm text-xs text-[var(--a-ink-2)]"><MapPin size={10} className="inline mr-0.5" />{place(s)}</p>
                        <p className="font-dm text-xs text-[var(--a-ink-3)]">
                          <DevIcon size={10} className="inline mr-0.5" />{s.os} · {s.browser} · from {s.origin || "direct"} · {since(s.startedAt)}
                        </p>
                      </div>
                    </div>
                    <span className="font-dm text-[11px] text-[var(--a-ink-3)] flex-shrink-0 text-right" title={stamp(s.lastSeen)}>active {timeAgo(s.lastSeen)}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Recent page views */}
        <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[var(--a-border)]">
            <Users size={14} className="text-[var(--a-blue)]" />
            <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">Recent Visitors</h2>
          </div>
          <div className={BOX} data-testid="visits-box">
            {d.recentViews.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="font-dm text-xs text-[var(--a-ink-3)]">No visits recorded yet</p>
              </div>
            ) : (
              d.recentViews.slice(0, 20).map((v) => {
                const DevIcon = DEVICE_ICONS[v.device] ?? Monitor;
                return (
                  <div key={v.id} className="px-5 py-3 flex items-start justify-between gap-2" data-testid="visit-row">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <DevIcon size={13} className="mt-0.5 text-[var(--a-ink-3)] flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="font-dm text-sm text-[var(--a-ink)] truncate">{v.page === "/" ? "Home" : v.page}</p>
                        <p className="font-dm text-xs text-[var(--a-ink-2)]"><MapPin size={10} className="inline mr-0.5" />{place(v)}</p>
                        <p className="font-dm text-xs text-[var(--a-ink-3)]">{v.source ?? v.origin} · {v.browser} · {v.os}</p>
                        {v.views7d ? <p className="font-dm text-[11px] font-semibold text-[var(--a-blue)]" data-testid="visit-count">{v.views7d} view{v.views7d === 1 ? "" : "s"} of this page in 7 days</p> : null}
                      </div>
                    </div>
                    <span className="font-dm text-[11px] text-[var(--a-ink-3)] flex-shrink-0 text-right">{stamp(v.createdAt)}<br />{timeAgo(v.createdAt)}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Clicked links and buttons */}
      <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] overflow-hidden" data-testid="recent-clicks">
        <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[var(--a-border)]">
          <Zap size={14} className="text-[#F47C20]" />
          <h2 className="font-syne font-bold text-sm text-[var(--a-ink)]">Links and buttons clicked</h2>
          <span className="font-dm text-xs text-[var(--a-ink-3)]">latest {d.recentClicks?.length ?? 0}</span>
        </div>
        <div className={BOX} data-testid="clicks-box">
          {!d.recentClicks?.length ? (
            <p className="px-5 py-8 text-center font-dm text-xs text-[var(--a-ink-3)]">No clicks recorded yet.</p>
          ) : (
            d.recentClicks.map((c) => (
              <div key={c.id} className="px-5 py-3 flex items-start justify-between gap-3" data-testid="click-row">
                <div className="min-w-0">
                  <p className="font-dm text-sm text-[var(--a-ink)] break-words">
                    <span className="font-semibold">{c.label}</span> <span className="text-[var(--a-ink-3)]">({c.kind})</span>
                    {c.href ? <span className="text-[var(--a-ink-3)]"> → {c.href}</span> : null}
                  </p>
                  <p className="font-dm text-xs text-[var(--a-ink-3)]">
                    on {c.page === "/" ? "Home" : c.page} · {c.device ?? "device unknown"} · <MapPin size={10} className="inline" /> {countryName(c.country) ? country(c.country) : "Location unknown"}
                  </p>
                  {c.clicks7d ? <p className="font-dm text-[11px] font-semibold text-[#C2410C]" data-testid="click-count">Clicked {c.clicks7d} time{c.clicks7d === 1 ? "" : "s"} in 7 days</p> : null}
                </div>
                <span className="font-dm text-[11px] text-[var(--a-ink-3)] flex-shrink-0 text-right">{stamp(c.createdAt)}<br />{timeAgo(c.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
