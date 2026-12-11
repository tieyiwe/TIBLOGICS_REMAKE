import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requirePermission } from "@/lib/require-admin";
import { ensureAnalyticsTables } from "@/lib/analytics/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/admin/permissions";

// Admin > Analytics > Visitors (polled every two minutes while the tab is
// visible): who is on the site now (with where they are, what page, since
// when), the latest visits and the latest clicked links and buttons, each
// with its time and location. Each list loads on its own: one failing query
// leaves the others showing, and the page lists what could not load.

export const dynamic = "force-dynamic";

export async function GET() {
  const unauth = await requirePermission("analytics");
  if (unauth) return unauth;

  const errors: string[] = [];
  const safe = async <T,>(label: string, p: Promise<T>, fallback: T): Promise<T> => {
    try {
      return await p;
    } catch (err) {
      console.error(`[analytics/realtime] ${label}`, err instanceof Error ? err.message : err);
      errors.push(label);
      return fallback;
    }
  };
  await ensureAnalyticsTables().catch((err) => console.error("[analytics/realtime] tables", err instanceof Error ? err.message : err));

  const now = Date.now();
  const fiveMinutesAgo = new Date(now - 5 * 60 * 1000);
  const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

  const [liveSessions, recentViews, dailyStats, topEvents, recentClicks] = await Promise.all([
    safe("live visitors", prisma.activeSession.findMany({ where: { lastSeen: { gte: fiveMinutesAgo } }, orderBy: { lastSeen: "desc" }, take: 50 }), []),
    safe(
      "recent visits",
      prisma.pageView.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, sessionId: true, page: true, origin: true, source: true, device: true, country: true, region: true, city: true, browser: true, os: true, createdAt: true },
      }),
      [],
    ),
    safe("pageviews by hour", prisma.pageView.findMany({ where: { createdAt: { gte: oneDayAgo } }, select: { createdAt: true } }), []),
    safe("features used", prisma.toolUsage.findMany({ where: { createdAt: { gte: sevenDaysAgo } }, orderBy: { createdAt: "desc" }, take: 500, select: { tool: true } }), []),
    safe(
      "recent clicks",
      prisma.clickEvent.findMany({
        orderBy: { createdAt: "desc" },
        take: 60,
        select: { id: true, createdAt: true, sessionId: true, page: true, area: true, label: true, kind: true, href: true, device: true, country: true },
      }),
      [],
    ),
  ]);

  // The last 24 hours: totals, and pages, sources, countries and devices ranked
  // over that same window (one clear time frame for the whole page).
  const [day, dayPages, daySources, dayCountries, dayDevices] = await Promise.all([
    safe(
      "24 hour totals",
      prisma.$queryRawUnsafe<Array<{ views: number; visitors: number; clicks: number }>>(
        `SELECT (SELECT count(*)::int FROM "PageView" WHERE "createdAt" >= $1) AS views,
                (SELECT count(DISTINCT "sessionId")::int FROM "PageView" WHERE "createdAt" >= $1) AS visitors,
                (SELECT count(*)::int FROM "ClickEvent" WHERE "createdAt" >= $1) AS clicks`,
        oneDayAgo,
      ),
      [],
    ),
    safe("top pages", prisma.pageView.groupBy({ by: ["page"], where: { createdAt: { gte: oneDayAgo } }, _count: { _all: true }, orderBy: { _count: { page: "desc" } }, take: 8 }), []),
    safe(
      "sources",
      prisma.$queryRawUnsafe<Array<{ k: string; n: number }>>(
        `SELECT COALESCE(NULLIF("source", ''), "origin", 'direct') AS k, count(DISTINCT "sessionId")::int AS n FROM "PageView" WHERE "createdAt" >= $1 GROUP BY 1 ORDER BY n DESC LIMIT 6`,
        oneDayAgo,
      ),
      [],
    ),
    safe(
      "countries",
      prisma.$queryRawUnsafe<Array<{ k: string; n: number }>>(
        `SELECT "country" AS k, count(DISTINCT "sessionId")::int AS n FROM "PageView" WHERE "createdAt" >= $1 AND "country" IS NOT NULL GROUP BY 1 ORDER BY n DESC LIMIT 8`,
        oneDayAgo,
      ),
      [],
    ),
    safe(
      "devices",
      prisma.$queryRawUnsafe<Array<{ k: string; n: number }>>(
        `SELECT "device" AS k, count(DISTINCT "sessionId")::int AS n FROM "PageView" WHERE "createdAt" >= $1 GROUP BY 1 ORDER BY n DESC`,
        oneDayAgo,
      ),
      [],
    ),
  ]);

  // Scans on every scanner: the last 24 hours and the latest ones (the scanned
  // sites are Scanner leads data, so only for people with that access).
  const seesScans = can((await getServerSession(authOptions).catch(() => null))?.user ?? null, "scanner_leads");
  const [scans24, recentScans] = seesScans
    ? await Promise.all([
        safe("scans, 24 hours", prisma.scanLog.count({ where: { createdAt: { gte: oneDayAgo } } }), 0),
        safe(
          "recent scans",
          prisma.scanLog.findMany({
            orderBy: { createdAt: "desc" },
            take: 30,
            select: { id: true, createdAt: true, url: true, domain: true, tool: true, outcome: true, country: true, region: true, city: true, device: true, staff: true },
          }),
          [],
        ),
      ])
    : [null, null];

  // How often each page was viewed and each link clicked over the last 7 days
  // (shown beside the recent visits and clicks).
  const [pageCounts, clickCounts] = await Promise.all([
    safe(
      "page view counts",
      prisma.pageView.groupBy({ by: ["page"], where: { createdAt: { gte: sevenDaysAgo }, page: { in: [...new Set(recentViews.map((v) => v.page))] } }, _count: { _all: true } }),
      [],
    ),
    safe(
      "click counts",
      prisma.clickEvent.groupBy({ by: ["label", "href"], where: { createdAt: { gte: sevenDaysAgo }, label: { in: [...new Set(recentClicks.map((c) => c.label))] } }, _count: { _all: true } }),
      [],
    ),
  ]);
  const viewsByPage = new Map(pageCounts.map((r) => [r.page, r._count._all]));
  const clicksByLink = new Map(clickCounts.map((r) => [`${r.label}\u0000${r.href ?? ""}`, r._count._all]));

  // Where each live visitor is: the city and region of their latest page view.
  const ids = liveSessions.map((s) => s.sessionId);
  const latest = ids.length
    ? await safe(
        "live visitor locations",
        prisma.pageView.findMany({ where: { sessionId: { in: ids }, createdAt: { gte: oneDayAgo } }, orderBy: { createdAt: "desc" }, select: { sessionId: true, city: true, region: true, country: true, source: true } }),
        [],
      )
    : [];
  const place = new Map<string, (typeof latest)[number]>();
  for (const v of latest) if (!place.has(v.sessionId)) place.set(v.sessionId, v);
  const live = liveSessions.map((s) => {
    const v = place.get(s.sessionId);
    return {
      sessionId: s.sessionId,
      page: s.page,
      device: s.device,
      browser: s.browser ?? "",
      os: s.os ?? "",
      origin: v?.source ?? s.origin,
      country: s.country ?? v?.country ?? null,
      region: v?.region ?? null,
      city: v?.city ?? null,
      startedAt: s.createdAt,
      lastSeen: s.lastSeen,
    };
  });

  // Hours in UTC (the page labels them so).
  const hourlyMap: Record<number, number> = {};
  for (let h = 0; h < 24; h++) hourlyMap[h] = 0;
  dailyStats.forEach((v) => { const hour = new Date(v.createdAt).getUTCHours(); hourlyMap[hour] = (hourlyMap[hour] ?? 0) + 1; });
  const hourly = Object.entries(hourlyMap).map(([h, count]) => ({ hour: parseInt(h), count }));

  const count = <T,>(rows: T[], key: (r: T) => string | null | undefined, n: number) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const k = key(r);
      if (k) m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
  };
  const topPages = count(recentViews, (v) => v.page, 8).map(([page, c]) => ({ page, count: c }));
  const topOrigins = count(recentViews, (v) => v.source ?? v.origin, 6).map(([origin, c]) => ({ origin, count: c }));
  const topCountries = count(recentViews, (v) => v.country, 8).map(([country, c]) => ({ country, count: c }));
  const topFeatures = count(topEvents, (e) => e.tool, 10).map(([feature, c]) => ({ feature, count: c }));
  const devices = Object.fromEntries(count(recentViews, (v) => v.device, 5));
  const liveByPage = count(live, (s) => s.page, 15).map(([page, c]) => ({ page, count: c }));
  const liveByCountry = count(live, (s) => s.country ?? "??", 15).map(([country, c]) => ({ country, count: c }));

  return NextResponse.json({
    liveByPage,
    liveByCountry,
    liveCount: live.length,
    liveSessions: live,
    recentViews: recentViews.slice(0, 40).map(({ sessionId: _s, ...v }) => ({ ...v, views7d: viewsByPage.get(v.page) ?? 1 })),
    recentClicks: recentClicks.map(({ sessionId: _s, ...c }) => ({ ...c, clicks7d: clicksByLink.get(`${c.label}\u0000${c.href ?? ""}`) ?? 1 })),
    topPages,
    topOrigins,
    topCountries,
    topFeatures,
    deviceBreakdown: { desktop: devices.desktop ?? 0, mobile: devices.mobile ?? 0, tablet: devices.tablet ?? 0, total: recentViews.length },
    hourly,
    scans: seesScans ? { last24h: scans24 ?? 0, recent: recentScans ?? [] } : null,
    last24h: {
      views: day[0]?.views ?? 0,
      visitors: day[0]?.visitors ?? 0,
      clicks: day[0]?.clicks ?? 0,
      pages: dayPages.map((r) => ({ k: r.page, n: r._count._all })),
      sources: daySources,
      countries: dayCountries,
      devices: dayDevices,
    },
    errors,
  });
}
