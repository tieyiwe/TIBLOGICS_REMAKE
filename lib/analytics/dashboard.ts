import { z } from "zod";
import prisma from "@/lib/db/reports";
import { can, type Viewer } from "@/lib/admin/permissions";
import type { Filters } from "./filters";
import { getGoals, getKpis, monthKey, whatChanged } from "./insights";
import { getAcquisition } from "./acquisition";
import { biggestLeak, getFunnels } from "./funnels";
import { getRevenue } from "./revenue";
import { splits, topButtons, topPages } from "./usage";
import { siteEngagement } from "./engagement";
import { agentFirstScores, websiteFirstScores } from "./score-stats";
import { ensureAnalyticsTables } from "./db";
import { countryName, flag } from "@/lib/geo";

// Admin > Analytics > Dashboard: one page of widgets each viewer arranges
// (order, size, which ones), saved per admin account. Each widget names the
// access it needs and the page with its details. Only the widgets on a
// viewer's dashboard are computed.

export type WidgetSize = "s" | "m" | "l";
/** The access a widget needs (any one of a list). */
type Perm = string | string[];

export interface WidgetDef {
  id: string;
  title: string;
  /** One line under the title. */
  hint: string;
  perm: Perm;
  size: WidgetSize;
  /** The page with the details (keeps the date range). */
  href: string;
}

const A = "/admin_pro/analytics";

/** Every widget, most important first (the default order). */
export const WIDGETS: WidgetDef[] = [
  // First: the headline numbers, then what needs action.
  { id: "kpi.live", title: "Live visitors", hint: "On the site in the last 5 minutes", perm: "analytics", size: "s", href: `${A}/visitors` },
  { id: "kpi.sales", title: "Sales", hint: "Paid records", perm: "insights", size: "s", href: `${A}/revenue` },
  { id: "kpi.revenue", title: "Revenue", hint: "Paid in this period", perm: "insights", size: "s", href: `${A}/revenue` },
  { id: "kpi.scans", title: "Scans", hint: "Websites scanned on every scanner", perm: "scanner_leads", size: "s", href: `${A}/scans` },
  { id: "attention", title: "Needs your attention", hint: "The biggest moves, goals behind pace and the worst funnel leak", perm: "insights", size: "l", href: `${A}/insights` },
  { id: "inbox", title: "Bookings and requests", hint: "The latest discovery calls and service requests: open one for the details", perm: ["appointments", "service_requests"], size: "l", href: "/admin_pro/appointments" },
  { id: "kpi.visitors", title: "Visitors", hint: "Sessions", perm: "analytics", size: "s", href: `${A}/acquisition` },
  { id: "kpi.leads", title: "Leads", hint: "Scanner emails, contact and service requests, magnets, scholarship applications", perm: "insights", size: "s", href: `${A}/funnels` },
  { id: "kpi.bookings", title: "Bookings", hint: "Discovery calls booked", perm: "insights", size: "s", href: `${A}/funnels` },
  { id: "kpi.conversion", title: "Conversion rate", hint: "Sign-ups, bookings and sales per visitor session", perm: "insights", size: "s", href: `${A}/funnels` },
  // Then where people come from and what they use.
  { id: "chart.traffic", title: "Traffic", hint: "Visitors and page views per day, against the period before", perm: "analytics", size: "l", href: `${A}/engagement` },
  { id: "countries", title: "Countries", hint: "Visitors by country", perm: "analytics", size: "m", href: `${A}/usage` },
  { id: "features", title: "Top used features", hint: "Tools and features used most", perm: "analytics", size: "m", href: `${A}/usage` },
  { id: "chart.revenue", title: "Revenue over time", hint: "Paid per day (or week)", perm: "insights", size: "m", href: `${A}/revenue` },
  { id: "funnels", title: "Funnels", hint: "Where people drop off", perm: "analytics", size: "m", href: `${A}/funnels` },
  { id: "sources", title: "Top sources", hint: "Where visitors come from, and what they do", perm: "analytics", size: "m", href: `${A}/acquisition` },
  { id: "pages", title: "Top pages", hint: "Most viewed pages", perm: "analytics", size: "m", href: `${A}/usage` },
  { id: "scores", title: "Scan scores", hint: "First-test averages: AI Agent Readiness and website scanner", perm: "scanner_leads", size: "m", href: `${A}/scans` },
  { id: "goals", title: "Goals this month", hint: "Month to date against the targets", perm: "insights", size: "m", href: `${A}/insights` },
  // Deeper detail.
  { id: "devices", title: "Devices", hint: "Mobile, desktop and tablet", perm: "analytics", size: "s", href: `${A}/usage` },
  { id: "kpi.views", title: "Page views", hint: "Pages viewed", perm: "analytics", size: "s", href: `${A}/engagement` },
  { id: "kpi.signups", title: "ARFA sign-ups", hint: "New learners", perm: "insights", size: "s", href: `${A}/funnels` },
  { id: "engagement", title: "Engagement", hint: "Pages per visit, time, bounce and returning visitors", perm: "analytics", size: "m", href: `${A}/engagement` },
  { id: "buttons", title: "Top clicks", hint: "Most clicked buttons and links", perm: "analytics", size: "m", href: `${A}/usage` },
];
const BY_ID = new Map(WIDGETS.map((w) => [w.id, w]));

const allowed = (viewer: Viewer, perm: Perm) => (Array.isArray(perm) ? perm : [perm]).some((k) => can(viewer, k));
export const permitted = (viewer: Viewer) => WIDGETS.filter((w) => allowed(viewer, w.perm));

// ── Layout (per admin account) ──────────────────────────────────────────────

export const LayoutInput = z.object({
  items: z.array(z.object({ id: z.string().max(40), size: z.enum(["s", "m", "l"]) })).max(60),
});
export type Layout = z.infer<typeof LayoutInput>;

const layoutKey = (email: string) => `analytics_dashboard:${email.trim().toLowerCase()}`.slice(0, 190);

export function defaultLayout(viewer: Viewer): Layout {
  return { items: permitted(viewer).map((w) => ({ id: w.id, size: w.size })) };
}

/** Known widgets the viewer may see, in their order; unknown or forbidden ones dropped. */
export function cleanLayout(l: Layout, viewer: Viewer): Layout {
  const ok = new Set(permitted(viewer).map((w) => w.id));
  const seen = new Set<string>();
  return { items: l.items.filter((i) => ok.has(i.id) && !seen.has(i.id) && seen.add(i.id)) };
}

export async function getLayout(email: string, viewer: Viewer): Promise<{ layout: Layout; custom: boolean }> {
  const row = await prisma.adminSettings.findUnique({ where: { key: layoutKey(email) } }).catch(() => null);
  if (row) {
    try {
      const parsed = LayoutInput.safeParse(JSON.parse(row.value));
      if (parsed.success) return { layout: cleanLayout(parsed.data, viewer), custom: true };
    } catch {
      /* default below */
    }
  }
  return { layout: defaultLayout(viewer), custom: false };
}

export async function saveLayout(email: string, layout: Layout | null): Promise<void> {
  const key = layoutKey(email);
  if (!layout) {
    await prisma.adminSettings.deleteMany({ where: { key } });
    return;
  }
  const value = JSON.stringify(layout);
  await prisma.adminSettings.upsert({ where: { key }, create: { key, value }, update: { value } });
}

// ── Data ───────────────────────────────────────────────────────────────────

export interface Num { cur: number; prev: number }
export interface DashboardData {
  kpis: Record<string, Num & { money?: boolean; pct?: boolean }>;
  traffic?: Array<{ day: string; visitors: number; views: number; prevVisitors: number; prevViews: number }>;
  revenue?: { bucket: string; points: Array<{ day: string; cents: number }> };
  attention?: Array<{ tone: "good" | "bad" | "warn"; text: string; href: string }>;
  goals?: Array<{ label: string; actual: number; target: number | null; pace: number; money: boolean }>;
  funnels?: Array<{ key: string; label: string; steps: Array<{ label: string; n: number }> }>;
  sources?: Array<{ source: string; sessions: number; prev: number; conversions: number }>;
  pages?: Array<{ page: string; views: number; prev: number }>;
  countries?: Array<{ code: string; name: string; flag: string; sessions: number }>;
  devices?: Array<{ key: string; sessions: number }>;
  engagement?: Array<{ key: string; label: string; cur: number; prev: number; unit: "n" | "s" | "%"; invert?: boolean }>;
  buttons?: Array<{ label: string; clicks: number; topPage: string | null }>;
  features?: Array<{ key: string; label: string; n: number; prev: number }>;
  inbox?: {
    items: Array<{ kind: "booking" | "request"; id: string; name: string; what: string; status: string; at: string; when: string | null; href: string }>;
    pendingBookings: number | null;
    newRequests: number | null;
  };
  scores?: Array<{ key: string; label: string; sites: number; average: number | null; atLeast80: number }>;
  errors: string[];
}

/** "agent-ready" → "Agent ready": the tool keys logged by the site, readable. */
function featureLabel(key: string): string {
  const s = key.replace(/[-_.]+/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : key;
}

const DAY = 86_400_000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

async function dailyTraffic(f: Filters) {
  const q = (from: Date, to: Date) =>
    prisma.$queryRawUnsafe<Array<{ d: Date; s: number; v: number }>>(
      `SELECT date_trunc('day', "createdAt") AS d, count(DISTINCT "sessionId")::int AS s, count(*)::int AS v
       FROM "PageView" WHERE "createdAt" >= $1 AND "createdAt" < $2 GROUP BY 1`,
      from,
      to,
    );
  const [cur, prev] = await Promise.all([q(f.from, f.to), q(f.prevFrom, f.prevTo)]);
  const curBy = new Map(cur.map((r) => [dayKey(new Date(r.d)), r]));
  const prevBy = new Map(prev.map((r) => [dayKey(new Date(r.d)), r]));
  const out: NonNullable<DashboardData["traffic"]> = [];
  const shift = f.from.getTime() - f.prevFrom.getTime();
  for (let t = Date.UTC(f.from.getUTCFullYear(), f.from.getUTCMonth(), f.from.getUTCDate()); t < f.to.getTime(); t += DAY) {
    const k = dayKey(new Date(t));
    const pk = dayKey(new Date(t - shift));
    out.push({ day: k, visitors: curBy.get(k)?.s ?? 0, views: curBy.get(k)?.v ?? 0, prevVisitors: prevBy.get(pk)?.s ?? 0, prevViews: prevBy.get(pk)?.v ?? 0 });
  }
  return out;
}

/** The data for these widgets (only those the viewer may see). One failing source leaves the others. */
export async function dashboardData(f: Filters, ids: string[], viewer: Viewer): Promise<DashboardData> {
  await ensureAnalyticsTables().catch(() => {});
  const want = new Set(ids.filter((id) => BY_ID.has(id) && allowed(viewer, BY_ID.get(id)!.perm)));
  const has = (...k: string[]) => k.some((x) => want.has(x));
  const data: DashboardData = { kpis: {}, errors: [] };
  const safe = async <T,>(label: string, p: () => Promise<T>): Promise<T | null> => {
    try {
      return await p();
    } catch (err) {
      console.error(`[analytics/dashboard] ${label}`, err instanceof Error ? err.message : err);
      data.errors.push(label);
      return null;
    }
  };
  const money = can(viewer, "insights");

  const [kpis, live, traffic, rev, changes, funnels, goals, acq, pages, split, eng, buttons, features, scans, scores] = await Promise.all([
    has("kpi.revenue", "kpi.leads", "kpi.bookings", "kpi.conversion", "kpi.visitors", "kpi.sales", "kpi.signups") ? safe("key numbers", () => getKpis(f, money)) : null,
    has("kpi.live") ? safe("live", () => prisma.activeSession.count({ where: { lastSeen: { gte: new Date(Date.now() - 5 * 60_000) } } })) : null,
    has("chart.traffic") ? safe("traffic", () => dailyTraffic(f)) : null,
    has("chart.revenue") ? safe("revenue", () => getRevenue(f)) : null,
    has("attention") ? safe("what changed", () => whatChanged(f)) : null,
    has("funnels", "attention") ? safe("funnels", () => getFunnels(f)) : null,
    has("goals", "attention") ? safe("goals", () => getGoals(monthKey(), money)) : null,
    has("sources") ? safe("sources", () => getAcquisition(f)) : null,
    has("pages") ? safe("pages", () => topPages(f)) : null,
    has("countries", "devices") ? safe("countries and devices", () => splits(f)) : null,
    has("engagement", "kpi.views") ? safe("engagement", () => siteEngagement(f)) : null,
    has("buttons") ? safe("clicks", () => topButtons(f)) : null,
    has("features")
      ? safe("features", async () => {
          const q = (from: Date, to: Date) => prisma.toolUsage.groupBy({ by: ["tool"], where: { createdAt: { gte: from, lt: to } }, _count: { _all: true }, orderBy: { _count: { tool: "desc" } }, take: 10 });
          const [cur, prev] = await Promise.all([q(f.from, f.to), q(f.prevFrom, f.prevTo)]);
          const before = new Map(prev.map((r) => [r.tool, r._count._all]));
          return cur.map((r) => ({ key: r.tool, label: featureLabel(r.tool), n: r._count._all, prev: before.get(r.tool) ?? 0 }));
        })
      : null,
    has("kpi.scans")
      ? safe("scans", async () => ({
          cur: await prisma.scanLog.count({ where: { createdAt: { gte: f.from, lt: f.to } } }),
          prev: await prisma.scanLog.count({ where: { createdAt: { gte: f.prevFrom, lt: f.prevTo } } }),
        }))
      : null,
    has("scores") ? safe("scan scores", async () => [await agentFirstScores(f.from, f.to), await websiteFirstScores(f.from, f.to)] as const) : null,
  ]);

  if (has("inbox")) {
    const seeBookings = can(viewer, "appointments");
    const seeRequests = can(viewer, "service_requests");
    const r = await safe("bookings and requests", async () => {
      const [appts, reqs, pending, fresh] = await Promise.all([
        seeBookings ? prisma.appointment.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { id: true, firstName: true, lastName: true, serviceType: true, status: true, createdAt: true, date: true, timeSlot: true } }) : [],
        seeRequests ? prisma.serviceRequest.findMany({ orderBy: { createdAt: "desc" }, take: 8, select: { id: true, firstName: true, lastName: true, service: true, status: true, createdAt: true } }) : [],
        seeBookings ? prisma.appointment.count({ where: { status: "PENDING" } }) : null,
        seeRequests ? prisma.serviceRequest.count({ where: { status: "NEW" } }) : null,
      ]);
      const items: NonNullable<DashboardData["inbox"]>["items"] = [
        ...appts.map((a) => ({ kind: "booking" as const, id: a.id, name: `${a.firstName} ${a.lastName}`.trim(), what: a.serviceType, status: String(a.status), at: a.createdAt.toISOString(), when: `${a.date.toISOString().slice(0, 10)}${a.timeSlot ? ` ${a.timeSlot}` : ""}`, href: `/admin_pro/appointments?open=${encodeURIComponent(a.id)}` })),
        ...reqs.map((q) => ({ kind: "request" as const, id: q.id, name: `${q.firstName} ${q.lastName}`.trim(), what: q.service, status: q.status, at: q.createdAt.toISOString(), when: null, href: `/admin_pro/service-requests?open=${encodeURIComponent(q.id)}` })),
      ].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 10);
      return { items, pendingBookings: pending, newRequests: fresh };
    });
    if (r) data.inbox = r;
  }
  for (const k of kpis ?? []) data.kpis[`kpi.${k.key}`] = { cur: k.cur, prev: k.prev, money: k.money, pct: k.pct };
  if (live != null) data.kpis["kpi.live"] = { cur: live, prev: live };
  if (scans) data.kpis["kpi.scans"] = scans;
  if (traffic) data.traffic = traffic;
  if (rev) data.revenue = { bucket: rev.bucket, points: rev.trend.map((p) => ({ day: p.day, cents: p.value })) };
  if (funnels) data.funnels = funnels.map((fn) => ({ key: fn.key, label: fn.label, steps: fn.steps.map((s) => ({ label: s.label, n: s.n })) }));
  if (goals) data.goals = goals.map((g) => ({ label: g.label, actual: g.actual, target: g.target, pace: g.pace, money: g.money }));
  if (has("attention")) {
    const items: NonNullable<DashboardData["attention"]> = [];
    for (const g of goals ?? []) {
      if (g.target && g.actual / g.target < g.pace) items.push({ tone: "warn", text: `${g.label} is behind pace: ${Math.round((g.actual / g.target) * 100)}% of the monthly target`, href: `${A}/insights` });
    }
    const leaks = (funnels ?? []).map((fn) => ({ fn, leak: biggestLeak(fn) })).filter((x) => x.leak).sort((a, b) => a.leak!.rate - b.leak!.rate);
    if (leaks[0]) items.push({ tone: "warn", text: `${leaks[0].fn.label}: only ${Math.round(leaks[0].leak!.rate * 100)}% go from ${leaks[0].leak!.from.label} to ${leaks[0].leak!.to.label}`, href: `${A}/funnels` });
    for (const m of (changes ?? []).slice(0, 6)) items.push({ tone: m.cur >= m.prev ? "good" : "bad", text: m.text, href: m.kind === "funnel" ? `${A}/funnels` : m.kind === "source" ? `${A}/acquisition` : `${A}/usage` });
    data.attention = items;
  }
  if (acq) data.sources = acq.sources.slice(0, 8).map((s) => ({ source: s.source, sessions: s.sessions, prev: s.prevSessions, conversions: s.signups + s.bookings + s.leads }));
  if (pages) data.pages = pages.slice(0, 8).map((p) => ({ page: p.page, views: p.views, prev: p.prevViews }));
  if (split) {
    const known = (k: string) => /^[A-Z]{2}$/.test(k);
    data.countries = split.countries.slice(0, 8).map((c) => ({ code: c.key, name: known(c.key) ? countryName(c.key) ?? c.key : "Unknown", flag: known(c.key) ? flag(c.key) : "🌐", sessions: c.sessions }));
    data.devices = split.devices.map((d) => ({ key: d.key, sessions: d.sessions }));
  }
  if (eng) {
    data.engagement = [
      { key: "pps", label: "Pages per visit", cur: Math.round(eng.cur.pagesPerSession * 10) / 10, prev: Math.round(eng.prev.pagesPerSession * 10) / 10, unit: "n" },
      { key: "time", label: "Engaged time", cur: Math.round(eng.cur.avgEngagedMs / 1000), prev: Math.round(eng.prev.avgEngagedMs / 1000), unit: "s" },
      { key: "bounce", label: "Bounce rate", cur: Math.round(eng.cur.bounceRate * 100), prev: Math.round(eng.prev.bounceRate * 100), unit: "%", invert: true },
      { key: "returning", label: "Returning visitors", cur: Math.round(eng.cur.returningRate * 100), prev: Math.round(eng.prev.returningRate * 100), unit: "%" },
    ];
    data.kpis["kpi.views"] = { cur: eng.cur.views, prev: eng.prev.views };
  }
  if (features) data.features = features;
  if (buttons) data.buttons = buttons.slice(0, 8).map((b) => ({ label: b.label, clicks: b.clicks, topPage: b.topPage }));
  if (scores) {
    data.scores = [
      { key: "agent", label: "AI Agent Readiness", sites: scores[0].sites, average: scores[0].average, atLeast80: scores[0].atLeast80.pct },
      { key: "website", label: "Website scanner", sites: scores[1].sites, average: scores[1].average, atLeast80: scores[1].atLeast80.pct },
    ];
  }
  return data;
}
