import { clientIp } from "@/lib/client-ip";
import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAgentScan } from "@/lib/agent-ready/scan-log";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { isScannerStaff } from "@/lib/scanner/staff";
import { hostOf, runScan, scanCents } from "@/lib/agent-ready/service";
import { freeFirstScan } from "@/lib/agent-ready/prices";
import { formatMoney } from "@/lib/blueprint/config";

// AI Agent Readiness: POST { url } checks a site and answers the report token.
// The first check of a site is free; the same site within a day shows that
// result again (no new scan); after that a new scan is paid (402 with the
// price; POST /api/tools/agent-ready/scan-checkout). 8 checks an hour per
// visitor address. Staff are never charged.

export const maxDuration = 60;

const Body = z.object({ url: z.string().trim().min(3).max(500) });

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const locale = await getLocale();
  const t = translatorFor(locale);
  const ip = clientIp(req.headers);
  const staff = await isScannerStaff();
  if (!(await checkRateLimit(`agent-ready:${ip}`, staff ? 60 : 8, 3_600_000))) {
    return NextResponse.json({ error: t("tools.agent.err.rate") }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: t("tools.agent.err.invalid") }, { status: 400 });
  const host = hostOf(parsed.data.url);
  if (!host) {
    // Admin Scan log: what was typed, even when it is not a website.
    const headers = req.headers;
    after(() => logAgentScan({ url: parsed.data.url, outcome: "invalid", errorCode: "invalid", staff, locale, headers }));
    return NextResponse.json({ error: t("tools.agent.err.invalid") }, { status: 400 });
  }
  // Scans in flight across the site: each holds a dozen connections.
  if (!(await checkRateLimit("agent-ready:global", 120, 600_000))) {
    return NextResponse.json({ error: t("tools.agent.err.busy") }, { status: 503 });
  }
  const out = await runScan(parsed.data.url, { locale, ip, staff });
  // Admin Scan log: every check, whatever happened.
  const headers = req.headers;
  after(() =>
    logAgentScan({
      url: parsed.data.url,
      host: out.ok ? null : out.host ?? host,
      outcome: out.ok ? (out.reused ? "reused" : "ok") : out.error === "paidScan" ? "limit" : out.error === "invalid" ? "invalid" : "error",
      errorCode: out.ok ? null : out.error,
      token: out.ok ? out.token : null,
      staff,
      locale,
      headers,
    }),
  );
  if (!out.ok && out.error === "paidScan") {
    // The free scan of this site is used: a new one is paid.
    const price = formatMoney(scanCents() ?? 0, locale);
    return NextResponse.json(
      { code: "paid_scan", host: out.host ?? host, price, error: t(freeFirstScan() ? "tools.agent.paidScan.title" : "tools.agent.paidScan.titleNoFree", { host: out.host ?? host, price }) },
      { status: 402 },
    );
  }
  if (!out.ok) {
    const key = ["invalid", "private", "unreachable", "refused", "timeout"].includes(out.error) ? out.error : "unreachable";
    return NextResponse.json({ error: t(`tools.agent.err.${key}`), code: key }, { status: key === "invalid" || key === "private" ? 400 : 502 });
  }
  return NextResponse.json({ token: out.token, reused: out.reused });
}
