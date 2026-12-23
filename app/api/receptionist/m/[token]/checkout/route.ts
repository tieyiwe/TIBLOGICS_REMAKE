import { onlyOpenCheckout } from "@/lib/payments/guard";
import { NextRequest, NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { findBotByToken } from "@/lib/receptionist/access";
import { isLiveBot, manageUrl, monthlyMessageCap, priceCents, stripePriceId } from "@/lib/receptionist/config";
import { RECEPTIONIST_PRODUCT } from "@/lib/receptionist/billing";

// POST: "Go live" — a monthly Stripe subscription for this assistant. The
// price comes only from server configuration (RECEPTIONIST_PRICE_CENTS or
// STRIPE_RECEPTIONIST_PRICE_ID). The webhook switches the bot to live
// (lib/receptionist/billing.ts) from metadata { product, botId }.

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const locale = await getLocale();
  const t = translatorFor(locale);
  const { token } = await params;
  const bot = await findBotByToken(token);
  if (!bot) return NextResponse.json({ error: t("tools.rcp.err.notFound") }, { status: 404 });
  if (!(await checkRateLimit(`rcp-checkout:${clientIp(req.headers)}`, 10, 3_600_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.slowDown") }, { status: 429 });
  }
  if (!bot.knowledge) return NextResponse.json({ error: t("tools.rcp.err.notReady") }, { status: 409 });
  if (isLiveBot(bot)) return NextResponse.json({ error: t("tools.rcp.err.alreadyLive") }, { status: 409 });
  // A subscription with a failed card is fixed on the billing page: a new
  // checkout would leave the owner paying twice.
  if (bot.plan === "live" && ["past_due", "unpaid"].includes(bot.subscriptionStatus ?? "")) {
    return NextResponse.json({ error: t("tools.rcp.err.fixBilling") }, { status: 409 });
  }
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: t("tools.rcp.err.paymentsOff") }, { status: 503 });

  const priceId = stripePriceId();
  const lineItem = priceId
    ? { price: priceId, quantity: 1 }
    : {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: priceCents(),
          recurring: { interval: "month" as const },
          product_data: {
            name: "TIBLOGICS AI Receptionist",
            description: t("tools.rcp.stripe.desc", { domain: bot.domain, n: monthlyMessageCap() }).slice(0, 300),
          },
        },
      };

  const metadata = { product: RECEPTIONIST_PRODUCT, botId: bot.id };
  const back = manageUrl(token);
  try {
    // No discount codes on this subscription: a dashboard code meant for
    // another product must not make a bot live for free.
    const codeBox = false;
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [lineItem as never],
      ...(bot.stripeCustomerId ? { customer: bot.stripeCustomerId } : bot.ownerEmail ? { customer_email: bot.ownerEmail } : {}),
      ...(codeBox ? { allow_promotion_codes: true } : {}),
      client_reference_id: bot.id,
      locale: locale === "fr" ? "fr" : "auto",
      success_url: `${back}?live=1&session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${back}?canceled=1`,
      metadata,
      subscription_data: { metadata },
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    await onlyOpenCheckout(`receptionist:${bot.id}`, session.id);
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[receptionist/checkout]", bot.id, err instanceof Error ? err.message : err);
    return NextResponse.json({ error: t("tools.rcp.err.checkoutFailed") }, { status: 502 });
  }
}
