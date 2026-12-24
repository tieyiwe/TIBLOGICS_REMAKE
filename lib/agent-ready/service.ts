import { isReversed, onlyOpenCheckout } from "@/lib/payments/guard";
import { createHash, randomBytes } from "crypto";
import type Stripe from "stripe";
import type { AgentReadyScan } from "@prisma/client";
import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { normEmail } from "@/lib/growth/outreach/normalize";
import { resolveCheckoutDiscount } from "@/lib/promotions/service";
import { recordAttribution } from "@/lib/growth/attribution";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { translatorFor } from "@/lib/i18n/server";
import { ensureAgentReadyTables } from "./db";
import { logAgentScan } from "./scan-log";
import { scanAgentReady, type AgentScan, type CheckId, type Area, type Status } from "./scan";
import { fixGuide, guidePlatform, KIT_FILES, type Fix, type KitFileName } from "./kit";
import { freeFirstScan, kitCents, priceFor, promoRunning, regularPriceFor, reportCents, reuseHours, scanCents, type Buy, type Tier } from "./prices";

export { kitCents, priceFor, reportCents, reuseHours, scanCents };
export type { Buy, Tier };

// AI Agent Readiness: the product.
//
//   free    the score, the verdict, how many AI agents are turned away and how
//           many problems there are, by area. Not which, not why.
//   report  ($25) every check and every AI agent: what passes, what fails, the
//           evidence (the robots.txt line, the status a firewall answered).
//   kit     ($50, or $25 more after the report) the report, a fix guide for
//           the site's own platform, the files to upload (robots.txt in two
//           versions, llms.txt, structured data) and re-scans to check the
//           fixes.
//
// What a tier may see is cut on the server (viewOf): the browser never gets
// more than was paid for. Staff (scanner permission) see everything.
//
//   AGENT_READY_REPORT_CENTS  default 2500 ("0" takes the tier off sale)
//   AGENT_READY_KIT_CENTS     default 5000
//   AGENT_READY_SCAN_CENTS    a new scan of a site already checked, default 500 (the first is free)
//   AGENT_READY_REUSE_HOURS   the same site within this many hours shows the last result (default 24)

export const AGENT_PRODUCT = "agent-ready";
export { KIT_RESCANS } from "./limits";
import { KIT_RESCANS } from "./limits";


const SITE = (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com").replace(/\/$/, "");
export const AGENT_PATH = "/tools/ai-agent-ready";

const LOCKED_CODE: Record<CheckId, string> = {
  assistants: "a1", search: "a2", firewall: "a3",
  rendered: "r1", basics: "r2", noBlockTags: "r3", speed: "r4", https: "r5",
  org: "d1", product: "d2", content: "d3", social: "d4",
  sitemap: "g1", llms: "g2", robotsFile: "g3", training: "t1",
};

/** TIBLOGICS's own sites (AGENT_READY_OWN_HOSTS adds more, comma-separated). */
export function isOwnHost(host: string): boolean {
  const extra = (process.env.AGENT_READY_OWN_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase().replace(/^www\./, "")).filter(Boolean);
  return ["tiblogics.com", ...extra].includes(host);
}

export const TOKEN_RE = /^[A-Za-z0-9_-]{24,64}$/;
const newToken = () => randomBytes(24).toString("base64url");
const newId = () => "ar" + randomBytes(12).toString("hex");
export const hashIp = (ip: string) => createHash("sha256").update(`${process.env.NEXTAUTH_SECRET ?? ""}:agent:${ip}`).digest("hex").slice(0, 32);

export async function scanByToken(token: string): Promise<AgentReadyScan | null> {
  if (!TOKEN_RE.test(token)) return null;
  await ensureAgentReadyTables();
  return prisma.agentReadyScan.findUnique({ where: { token } });
}


export function hostOf(raw: string): string | null {
  let v = raw.trim();
  if (!v) return null;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const h = new URL(v).hostname.toLowerCase().replace(/\.+$/, "").replace(/^www\./, "");
    return h && h.length <= 253 && h.includes(".") ? h : null;
  } catch {
    return null;
  }
}

export type RunScanResult = { ok: true; token: string; reused: boolean } | { ok: false; error: string; host?: string };

async function saveScanRow(
  scan: AgentScan,
  opts: { locale: Locale; ip: string; staff: boolean },
  extra: { scanSessionId?: string; amountPaid?: number; email?: string | null; reusedFrom?: string; updatedAt?: Date } = {},
): Promise<string> {
  const token = newToken();
  await prisma.agentReadyScan.create({
    data: {
      id: newId(),
      token,
      url: scan.url.slice(0, 500),
      host: scan.host.slice(0, 253),
      locale: opts.locale,
      ipHash: hashIp(opts.ip),
      score: scan.score,
      firstScore: scan.score,
      verdict: scan.verdict,
      result: scan as unknown as object,
      staff: opts.staff,
      ...(extra.scanSessionId ? { scanSessionId: extra.scanSessionId, amountPaid: extra.amountPaid ?? 0, paidAt: new Date(), email: extra.email ?? null } : {}),
      ...(extra.reusedFrom ? { reusedFrom: extra.reusedFrom } : {}),
      ...(extra.updatedAt ? { updatedAt: extra.updatedAt } : {}),
    },
  });
  return token;
}

/**
 * A check from the home page or the landing page.
 *
 *   - The same site checked within reuseHours(): that result again, as a new
 *     free report for this visitor (a copy: never another visitor's report,
 *     which may be paid). Nothing is fetched, so it costs nothing to run.
 *   - Otherwise the first check of a site is free; after that a new scan is
 *     paid (scanCents, through startScanCheckout). Staff are never charged.
 */
export async function runScan(url: string, opts: { locale: Locale; ip: string; staff: boolean }): Promise<RunScanResult> {
  await ensureAgentReadyTables();
  const host = hostOf(url);
  if (!host) return { ok: false, error: "invalid" };
  // Our own site: never charged and never scanned again for a visitor. They
  // see the last stored result, in full (a showcase); only a staff check
  // (from admin) measures it afresh. The first one ever is scanned once.
  if (isOwnHost(host) && !opts.staff) {
    const last = await prisma.agentReadyScan.findFirst({ where: { host, reusedFrom: null }, orderBy: { updatedAt: "desc" } });
    if (last) {
      const token = await saveScanRow(last.result as unknown as AgentScan, opts, { reusedFrom: last.id, updatedAt: last.updatedAt });
      await prisma.agentReadyScan.update({ where: { token }, data: { tier: "report" } });
      return { ok: true, token, reused: true };
    }
    const out = await scanAgentReady(url);
    if (!out.ok) return { ok: false, error: out.error };
    return { ok: true, token: await saveScanRow(out.scan, opts), reused: false };
  }
  const hours = reuseHours();
  if (hours > 0) {
    // Only customers' checks are reused: a team scan from admin stays
    // invisible here and never uses up the site's free check.
    const recent = await prisma.agentReadyScan.findFirst({
      where: { host, staff: false, updatedAt: { gte: new Date(Date.now() - hours * 3_600_000) } },
      orderBy: { updatedAt: "desc" },
    });
    if (recent) {
      // The copy keeps the original's time, so the next paid scan opens when it would have.
      const token = await saveScanRow(recent.result as unknown as AgentScan, opts, { reusedFrom: recent.id, updatedAt: recent.updatedAt });
      return { ok: true, token, reused: true };
    }
  }
  if (!opts.staff && scanCents()) {
    // The first check of a site is free unless admin turned that off.
    const before = freeFirstScan() ? await prisma.agentReadyScan.count({ where: { host, staff: false } }) : 1;
    if (before > 0) return { ok: false, error: "paidScan", host };
  }
  const out = await scanAgentReady(url);
  if (!out.ok) return { ok: false, error: out.error };
  return { ok: true, token: await saveScanRow(out.scan, opts), reused: false };
}

/** Admin scans reuse a check of the same site from this many days back. */
export const ADMIN_REUSE_DAYS = 7;

const ADMIN_SCAN_ERR: Record<string, string> = {
  invalid: "That is not a website address",
  private: "That address cannot be scanned (private or internal network)",
  unreachable: "The site did not answer",
  refused: "The site refused the connection",
  timeout: "The site took too long to answer. Try again.",
};

export type AdminScanResult =
  | { ok: true; token: string; host: string; score: number; verdict: string; reused: boolean; scannedAt: string }
  | { ok: false; error: string };

/**
 * Admin > AI Agent Readiness > Scan a site: a full kit for the team to
 * implement for a client. A check of the same site in the last
 * ADMIN_REUSE_DAYS (by a customer or the team) is reused unless `fresh`; the
 * result goes on its own staff row with the kit, so the customer's row and
 * what they paid for are untouched.
 */
export async function adminScan(url: string, opts: { fresh: boolean; by: string; ip: string }): Promise<AdminScanResult> {
  await ensureAgentReadyTables();
  const host = hostOf(url);
  if (!host) return { ok: false, error: "That is not a website address" };
  let scan: AgentScan;
  let reusedFrom: string | undefined;
  let updatedAt: Date | undefined;
  const recent = opts.fresh
    ? null
    : await prisma.agentReadyScan.findFirst({
        where: { host, updatedAt: { gte: new Date(Date.now() - ADMIN_REUSE_DAYS * 86_400_000) } },
        orderBy: { updatedAt: "desc" },
      });
  if (recent) {
    scan = recent.result as unknown as AgentScan;
    reusedFrom = recent.reusedFrom ?? recent.id;
    updatedAt = recent.updatedAt;
  } else {
    const out = await scanAgentReady(url);
    if (!out.ok) {
      void logAgentScan({ url, host, outcome: out.error === "invalid" ? "invalid" : "error", errorCode: out.error, staff: true, from: "admin" });
      return { ok: false, error: ADMIN_SCAN_ERR[out.error] ?? "The scan did not finish. Try again." };
    }
    scan = out.scan;
  }
  const token = await saveScanRow(scan, { locale: "en", ip: opts.ip, staff: true }, { reusedFrom, updatedAt });
  void logAgentScan({ url, host: scan.host, outcome: recent ? "reused" : "ok", token, staff: true, from: "admin" });
  await prisma.agentReadyScan.update({ where: { token }, data: { tier: "kit", grantedBy: `admin scan: ${opts.by}`.slice(0, 200), ...(updatedAt ? { updatedAt } : {}) } });
  return { ok: true, token, host: scan.host, score: scan.score, verdict: scan.verdict, reused: !!recent, scannedAt: (updatedAt ?? new Date()).toISOString() };
}

/** Stripe checkout for a new scan of a site already checked once. */
export async function startScanCheckout(
  url: string,
  locale: Locale,
  cookieHeader: string | null,
): Promise<{ ok: true; url: string } | { ok: false; error: "notOnSale" | "paymentsOff" | "failed" | "invalid" }> {
  const host = hostOf(url);
  if (!host) return { ok: false, error: "invalid" };
  const price = scanCents();
  if (!price) return { ok: false, error: "notOnSale" };
  if (!process.env.STRIPE_SECRET_KEY) return { ok: false, error: "paymentsOff" };
  const t = translatorFor(locale);
  const metadata = { product: AGENT_PRODUCT, buy: "scan", host, url: url.trim().slice(0, 450), locale };
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: price,
            product_data: { name: t("tools.agent.buy.scanName"), description: t("tools.agent.buy.scanDesc", { host }).slice(0, 300) },
          },
        },
      ],
      locale: locale === "fr" ? "fr" : "auto",
      success_url: `${SITE}${AGENT_PATH}/paid?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITE}${AGENT_PATH}?canceled=1`,
      metadata,
      payment_intent_data: { metadata },
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    await recordAttribution({ kind: "agent-ready", refId: session.id, cookieHeader, amountCents: price }).catch(() => {});
    return { ok: true, url: session.url };
  } catch (err) {
    console.error("[agent-ready/scan-checkout]", err instanceof Error ? err.message : err);
    return { ok: false, error: "failed" };
  }
}

/**
 * A paid scan (the buyer's return, or the webhook): runs it once per payment
 * and returns its report. A site that does not answer leaves nothing saved,
 * so the same payment can be tried again.
 */
export async function runPaidScan(session: Stripe.Checkout.Session): Promise<{ ok: true; token: string } | { ok: false; error: string; host?: string }> {
  const m = session.metadata ?? {};
  if (m.product !== AGENT_PRODUCT || m.buy !== "scan" || session.mode !== "payment" || !m.url) return { ok: false, error: "invalid" };
  const paid = session.payment_status === "paid" || (session.status === "complete" && session.payment_status === "no_payment_required");
  if (!paid) return { ok: false, error: "unpaid" };
  await ensureAgentReadyTables();
  const existing = await prisma.agentReadyScan.findUnique({ where: { scanSessionId: session.id }, select: { token: true } });
  if (existing) return { ok: true, token: existing.token };
  const out = await scanAgentReady(m.url);
  if (!out.ok) {
    void logAgentScan({ url: m.url, host: m.host, outcome: "error", errorCode: `paid:${out.error}` });
    return { ok: false, error: out.error, host: m.host };
  }
  // The buyer's language, carried through Stripe (Swahili included).
  const locale = (isLocale(m.locale) ? m.locale : session.locale === "fr" ? "fr" : "en") as Locale;
  try {
    const token = await saveScanRow(out.scan, { locale, ip: "stripe", staff: false }, {
      scanSessionId: session.id,
      amountPaid: session.amount_total ?? 0,
      email: normEmail(session.customer_details?.email ?? session.customer_email ?? null),
    });
    void logAgentScan({ url: m.url, host: m.host, outcome: "paid", token, locale });
    return { ok: true, token };
  } catch {
    // The webhook and the return page ran it at the same time: one row won.
    const won = await prisma.agentReadyScan.findUnique({ where: { scanSessionId: session.id }, select: { token: true } });
    return won ? { ok: true, token: won.token } : { ok: false, error: "unreachable" };
  }
}

/** The kit's re-scan: the same report, measured again (to check the fixes). */
export async function rescan(row: AgentReadyScan, staff: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!staff && (row.tier !== "kit" || row.rescans >= KIT_RESCANS)) return { ok: false, error: "noRescans" };
  // One at a time, and not twice a minute (each costs a dozen requests).
  const n = await prisma.agentReadyScan.updateMany({
    where: { id: row.id, rescans: row.rescans, updatedAt: { lt: new Date(Date.now() - 60_000) } },
    data: { updatedAt: new Date(), ...(staff ? {} : { rescans: { increment: 1 } }) },
  });
  if (n.count !== 1) return { ok: false, error: "busy" };
  const out = await scanAgentReady(row.url);
  void logAgentScan({ url: row.url, host: row.host, outcome: out.ok ? "rescan" : "error", errorCode: out.ok ? null : `rescan:${out.error}`, token: row.token, staff });
  if (!out.ok) {
    if (!staff) await prisma.agentReadyScan.update({ where: { id: row.id }, data: { rescans: { decrement: 1 } } });
    return { ok: false, error: out.error };
  }
  await prisma.agentReadyScan.update({
    where: { id: row.id },
    data: { score: out.scan.score, verdict: out.scan.verdict, result: out.scan as unknown as object, updatedAt: new Date() },
  });
  return { ok: true };
}

// ---------------------------------------------------------------------------
// What each tier sees
// ---------------------------------------------------------------------------

export interface AgentView {
  token: string;
  host: string;
  url: string;
  scannedAt: string;
  score: number;
  verdict: AgentScan["verdict"];
  platform: string | null;
  guidePlatform: string;
  shop: boolean;
  tier: Tier;
  staff: boolean;
  /** The teaser every tier gets. */
  summary: {
    assistantsBlocked: number;
    assistantsTotal: number;
    searchBlocked: number;
    searchTotal: number;
    firewallRefused: number;
    problems: number;
    byArea: Record<Area, number>;
    /** The locked list: a neutral code per check (not its name), so the free
     *  view does not reveal which files or settings need fixing. */
    checks: Array<{ code: string; area: Area }>;
  };
  prices: { report: number | null; kit: number | null; scan: number | null };
  /** The holiday price while it runs: when it ends, and the regular prices (crossed out). */
  promo: { endsAt: string; regular: { report: number | null; kit: number | null } } | null;
  /** This report shows a recent check of the same site again (not a new scan). */
  reused: boolean;
  /** When a new (paid) scan of this site can be run (ISO); before that, a check shows this result. */
  scanAgainAt: string;
  // report and kit
  checks?: Array<{ id: CheckId; area: Area; status: Status; points: number; max: number; facts: AgentScan["checks"][number]["facts"] }>;
  agents?: AgentScan["agents"];
  testedPaths?: string[];
  cdn?: string | null;
  product?: AgentScan["product"];
  // kit
  fixes?: Fix[];
  files?: KitFileName[];
  rescansLeft?: number;
}

export function viewOf(row: AgentReadyScan, staff: boolean): AgentView {
  const scan = row.result as unknown as AgentScan;
  const tier: Tier = staff ? "kit" : (row.tier as Tier);
  const c = (id: CheckId) => scan.checks.find((x) => x.id === id);
  const len = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  const counted = scan.checks.filter((x) => x.status === "fail" || x.status === "warn");
  const byArea: Record<Area, number> = { access: 0, read: 0, data: 0, guide: 0 };
  for (const x of counted) byArea[x.area]++;
  const view: AgentView = {
    token: row.token,
    host: row.host,
    url: row.url,
    scannedAt: scan.scannedAt,
    score: row.score,
    verdict: scan.verdict,
    // What our own site runs on is never shown (the fix guide uses it for other sites).
    platform: isOwnHost(row.host) ? null : scan.platform,
    guidePlatform: guidePlatform(scan.platform),
    shop: scan.shop,
    tier,
    staff,
    summary: {
      assistantsBlocked: len(c("assistants")?.facts.blocked),
      assistantsTotal: scan.agents.filter((a) => a.role === "assistant").length,
      searchBlocked: len(c("search")?.facts.blocked),
      searchTotal: scan.agents.filter((a) => a.role === "search").length,
      firewallRefused: len(c("firewall")?.facts.refusedUseful),
      problems: counted.length,
      byArea,
      checks: scan.checks.filter((x) => x.id !== "training").map((x) => ({ code: LOCKED_CODE[x.id], area: x.area })),
    },
    // Our own site is a showcase: no offers on it.
    prices: isOwnHost(row.host)
      ? { report: null, kit: null, scan: null }
      : { report: priceFor(row.tier as Tier, "report"), kit: priceFor(row.tier as Tier, "kit"), scan: scanCents() },
    promo: (() => {
      const end = isOwnHost(row.host) ? null : promoRunning();
      return end ? { endsAt: end.toISOString(), regular: { report: regularPriceFor(row.tier as Tier, "report"), kit: regularPriceFor(row.tier as Tier, "kit") } } : null;
    })(),
    reused: !!row.reusedFrom,
    scanAgainAt: new Date(row.updatedAt.getTime() + reuseHours() * 3_600_000).toISOString(),
  };
  if (tier === "free") return view;
  view.checks = scan.checks.map((x) => ({ id: x.id, area: x.area, status: x.status, points: x.points, max: x.max, facts: x.facts }));
  view.agents = scan.agents;
  view.testedPaths = scan.testedPaths;
  view.cdn = scan.cdn;
  view.product = scan.product;
  if (tier !== "kit") return view;
  view.fixes = fixGuide(scan);
  view.files = [...KIT_FILES];
  view.rescansLeft = staff ? 99 : Math.max(0, KIT_RESCANS - row.rescans);
  return view;
}

// ---------------------------------------------------------------------------
// Payment
// ---------------------------------------------------------------------------

export async function startCheckout(
  row: AgentReadyScan,
  buy: Buy,
  locale: Locale,
  cookieHeader: string | null,
  email?: string | null,
  deliverLocale?: Locale,
): Promise<{ ok: true; url: string } | { ok: false; error: "notOnSale" | "paymentsOff" | "failed" | "owned" | "nothingToFix" }> {
  const tier = row.tier as Tier;
  if ((buy === "report" && tier !== "free") || tier === "kit") return { ok: false, error: "owned" };
  // 100/100: nothing to fix, so the fix kit is not sold for it.
  if (buy === "kit" && row.score >= 100) return { ok: false, error: "nothingToFix" };
  // Only when something is being bought: anyone with a shared report link
  // could otherwise change where its owner's emails go.
  // The delivery address and language, given before payment (Stripe pre-fills the address).
  if (email || deliverLocale) {
    const data = { ...(email ? { email } : {}), ...(deliverLocale ? { locale: deliverLocale } : {}) };
    await prisma.agentReadyScan.update({ where: { id: row.id }, data });
    row = { ...row, ...data };
  }
  const price = priceFor(tier, buy);
  if (!price) return { ok: false, error: "notOnSale" };
  if (!process.env.STRIPE_SECRET_KEY) return { ok: false, error: "paymentsOff" };
  const t = translatorFor(locale);
  const metadata = { product: AGENT_PRODUCT, scanId: row.id, buy };
  try {
    const discount = await resolveCheckoutDiscount({
      lines: [{ key: "other", amountCents: price }],
      recurring: false,
      buyer: { email: row.email ?? undefined },
    });
    const back = `${SITE}${AGENT_PATH}/r/${row.token}`;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: price,
            product_data: {
              name: t(buy === "kit" ? (tier === "report" ? "tools.agent.buy.kitUpgradeName" : "tools.agent.buy.kitName") : "tools.agent.buy.reportName"),
              description: t(buy === "kit" ? "tools.agent.buy.kitDesc" : "tools.agent.buy.reportDesc", { host: row.host }).slice(0, 300),
            },
          },
        },
      ],
      ...(row.email ? { customer_email: row.email } : {}),
      ...(discount.couponId ? { discounts: [{ coupon: discount.couponId }] } : discount.allowPromotionCodes ? { allow_promotion_codes: true } : {}),
      client_reference_id: row.id,
      locale: locale === "fr" ? "fr" : "auto",
      success_url: `${back}?paid=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${back}?canceled=1`,
      metadata: { ...discount.metadata, ...metadata },
      payment_intent_data: { metadata },
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    await onlyOpenCheckout(`agent-ready:${row.id}`, session.id);
    await recordAttribution({ kind: "agent-ready", refId: row.id, cookieHeader, amountCents: price }).catch(() => {});
    return { ok: true, url: session.url };
  } catch (err) {
    console.error("[agent-ready/checkout]", err instanceof Error ? err.message : err);
    return { ok: false, error: "failed" };
  }
}

/**
 * A completed checkout (webhook, or the buyer's return with session_id).
 * Conditional updates, so a retried webhook and the return page count a
 * payment once. Returns true when the scan has what this session bought.
 */
export async function markPaid(session: Stripe.Checkout.Session): Promise<boolean> {
  if (session.metadata?.product !== AGENT_PRODUCT || session.mode !== "payment") return false;
  const id = session.metadata.scanId;
  const buy = session.metadata.buy === "kit" ? "kit" : session.metadata.buy === "report" ? "report" : null;
  if (!id || !/^ar[0-9a-f]{24}$/.test(id) || !buy) return false;
  const paid = session.payment_status === "paid" || (session.status === "complete" && session.payment_status === "no_payment_required");
  if (!paid || (await isReversed(session.id))) return false;
  await ensureAgentReadyTables();
  const email = normEmail(session.customer_details?.email ?? session.customer_email ?? null);
  const amount = session.amount_total ?? 0;
  const n =
    buy === "kit"
      ? await prisma.agentReadyScan.updateMany({
          // Not this session already (a retried webhook, even after a refund),
          // but a new purchase after a refund does unlock again.
          where: { id, tier: { in: ["free", "report"] }, OR: [{ kitSessionId: null }, { kitSessionId: { not: session.id } }] },
          data: { tier: "kit", kitSessionId: session.id, amountPaid: { increment: amount }, paidAt: new Date() },
        })
      : await prisma.agentReadyScan.updateMany({
          where: { id, tier: "free", OR: [{ reportSessionId: null }, { reportSessionId: { not: session.id } }] },
          data: { tier: "report", reportSessionId: session.id, amountPaid: { increment: amount }, paidAt: new Date() },
        });
  if (email) await prisma.agentReadyScan.updateMany({ where: { id, email: null }, data: { email } });
  const row = await prisma.agentReadyScan.findUnique({ where: { id } });
  if (!row) return false;
  if (n.count === 1) {
    const { sendOrRetry } = await import("@/lib/mail/retry");
    void sendOrRetry(buy === "kit" ? "agent-kit" : "agent-report", row.id).catch(() => {}); // logged, and noted on the row
  
  }
  return buy === "kit" ? row.tier === "kit" : row.tier !== "free";
}

/**
 * Sends the purchase email (report or kit, with the PDF and files) and records
 * the outcome on the row, so admin sees it and can send it again.
 */
export async function deliverPurchase(id: string, buy: Buy): Promise<{ ok: boolean; error?: string }> {
  const row = await prisma.agentReadyScan.findUnique({ where: { id } });
  if (!row) return { ok: false, error: "Not found" };
  if (!row.email) {
    await prisma.agentReadyScan.update({ where: { id }, data: { emailError: "No email address" } });
    return { ok: false, error: "No email address" };
  }
  try {
    const { sendAgentReceipt } = await import("./email");
    await sendAgentReceipt(row, buy);
    await prisma.agentReadyScan.update({ where: { id }, data: { emailedAt: new Date(), emailError: null } });
    return { ok: true };
  } catch (err) {
    const msg = (err instanceof Error ? err.message : String(err)).slice(0, 300);
    console.error("[agent-ready] receipt", msg);
    await prisma.agentReadyScan.update({ where: { id }, data: { emailError: msg } }).catch(() => {});
    return { ok: false, error: msg };
  }
}

/** The purchase email while what was bought is still theirs; throws when it did not go out (lib/mail/retry.ts). */
export async function sendPurchase(id: string, buy: Buy): Promise<void> {
  const row = await prisma.agentReadyScan.findUnique({ where: { id }, select: { tier: true, email: true } });
  if (!row?.email || row.tier === "free" || (buy === "kit" && row.tier !== "kit")) return;
  const out = await deliverPurchase(id, buy);
  if (!out.ok) throw new Error(out.error ?? "Not sent");
}

/** Staff give a report or the kit without payment (a client, a partner, a correction). */
export async function grantTier(id: string, tier: "report" | "kit", by: string, email?: string | null): Promise<boolean> {
  await ensureAgentReadyTables();
  const n = await prisma.agentReadyScan.updateMany({
    where: { id, ...(tier === "report" ? { tier: "free" } : { tier: { in: ["free", "report"] } }) },
    data: { tier, grantedBy: by.slice(0, 200), ...(email ? { email } : {}) },
  });
  return n.count === 1;
}

/**
 * A refunded or disputed checkout takes back what it bought, and the amount
 * comes off the scan's revenue. Returns a note for the refund email, or null.
 */
export async function refundAgentSession(sessionId: string, amountCents = 0): Promise<string | null> {
  await ensureAgentReadyTables();
  const less = (where: string) =>
    prisma.$executeRawUnsafe(`UPDATE "AgentReadyScan" SET "amountPaid" = GREATEST(0, "amountPaid" - $2) WHERE ${where} = $1`, sessionId, amountCents);
  const scan = await prisma.agentReadyScan.findUnique({ where: { scanSessionId: sessionId }, select: { id: true } }).catch(() => null);
  if (scan) {
    await less(`"scanSessionId"`);
    return "AI Agent Readiness scan refunded (its report stays available).";
  }
  const kit = await prisma.agentReadyScan.updateMany({
    where: { kitSessionId: sessionId, tier: "kit" },
    data: { tier: "report" },
  });
  // A kit bought straight away (no report session) goes back to free.
  if (kit.count) {
    await prisma.agentReadyScan.updateMany({ where: { kitSessionId: sessionId, reportSessionId: null }, data: { tier: "free" } });
    await less(`"kitSessionId"`);
    return "AI Agent Readiness kit taken back.";
  }
  // The report refunded: the kit upgrade was priced on top of it, so both go.
  const report = await prisma.agentReadyScan.updateMany({ where: { reportSessionId: sessionId, tier: { not: "free" } }, data: { tier: "free" } });
  if (report.count) await less(`"reportSessionId"`);
  return report.count ? "AI Agent Readiness report locked again." : null;
}
