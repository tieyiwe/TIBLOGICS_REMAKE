import { clientIp } from "@/lib/client-ip";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { startScanCheckout } from "@/lib/agent-ready/service";

// POST { url }: Stripe checkout for a new scan of a site whose free scan is used.
// The price comes from the server; the scan runs after payment
// (/tools/ai-agent-ready/paid, and the webhook).

const Body = z.object({ url: z.string().trim().min(3).max(450) });

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const locale = await getLocale();
  const t = translatorFor(locale);
  if (!(await checkRateLimit(`agent-ready-scan-checkout:${clientIp(req.headers)}`, 10, 3_600_000))) {
    return NextResponse.json({ error: t("tools.agent.err.rate") }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: t("tools.agent.err.invalid") }, { status: 400 });
  const out = await startScanCheckout(parsed.data.url, locale, req.headers.get("cookie"));
  if (!out.ok) return NextResponse.json({ error: t(`tools.agent.err.${out.error}`) }, { status: out.error === "invalid" ? 400 : 502 });
  return NextResponse.json({ url: out.url });
}
