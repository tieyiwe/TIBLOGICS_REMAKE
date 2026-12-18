import { NextRequest, NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { findBotByToken } from "@/lib/receptionist/access";
import { manageUrl } from "@/lib/receptionist/config";

// POST: Stripe's hosted billing portal (card, invoices, cancel), the same way
// the Readiness Monitor opens it (app/api/monitor/[token]/billing).

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const locale = await getLocale();
  const t = translatorFor(locale);
  const { token } = await params;
  const bot = await findBotByToken(token);
  if (!bot) return NextResponse.json({ error: t("tools.rcp.err.notFound") }, { status: 404 });
  if (!(await checkRateLimit(`rcp-portal:${clientIp(req.headers)}`, 20, 3_600_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.slowDown") }, { status: 429 });
  }
  if (!bot.stripeCustomerId || !process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: t("tools.rcp.err.billingUnavailable") }, { status: 409 });
  }
  try {
    const portal = await stripe.billingPortal.sessions.create({
      customer: bot.stripeCustomerId,
      return_url: manageUrl(token),
      locale: locale === "fr" ? "fr" : "auto",
    });
    return NextResponse.json({ url: portal.url });
  } catch (err) {
    console.error("[receptionist/billing]", bot.id, err instanceof Error ? err.message : err);
    return NextResponse.json({ error: t("tools.rcp.err.billingFailed") }, { status: 502 });
  }
}
