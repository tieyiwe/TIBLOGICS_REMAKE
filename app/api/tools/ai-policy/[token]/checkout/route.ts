import { onlyOpenCheckout } from "@/lib/payments/guard";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getT, translatorFor } from "@/lib/i18n/server";
import { findPolicyByToken } from "@/lib/policy/access";
import { POLICY_PRODUCT } from "@/lib/policy/billing";
import { kitUrl, policyPrice } from "@/lib/policy/config";

// The full kit: one-time Stripe Checkout for the preview this private link
// opens. The price comes from server configuration, never the request; the
// email is the one given with the answers. The return URLs carry the token,
// so the customer lands back on their kit and the "ready" email can link it.

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const t = await getT();
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`policy-checkout:${ip}`, 10, 3_600_000))) {
    return NextResponse.json({ error: t("tools.policy.api.rate") }, { status: 429 });
  }
  const { token } = await params;
  const row = await findPolicyByToken(token);
  if (!row) return NextResponse.json({ error: t("tools.policy.api.notFound") }, { status: 404 });
  if (row.status !== "preview") return NextResponse.json({ error: t("tools.policy.api.alreadyPaid") }, { status: 409 });
  const price = policyPrice();
  if (!price) return NextResponse.json({ error: t("tools.policy.api.notOnSale") }, { status: 503 });
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: t("tools.policy.api.paymentsOff") }, { status: 503 });
  if (!row.email) return NextResponse.json({ error: t("tools.policy.err.email") }, { status: 400 });

  const kt = translatorFor(row.locale === "fr" ? "fr" : "en");
  // The price quoted here travels with the session (set by us, never by the
  // buyer), so a price change mid-checkout cannot strand a paid order.
  const metadata = { product: POLICY_PRODUCT, policyId: row.id, priceCents: String(price) };
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: price,
          product_data: {
            name: `TIBLOGICS ${kt("tools.policy.name")}`,
            description: kt("tools.policy.stripeDesc", { org: row.orgName }).slice(0, 300),
          },
        },
      }],
      customer_email: row.email,
      client_reference_id: row.id,
      locale: row.locale === "fr" ? "fr" : "auto",
      success_url: `${kitUrl(token)}?paid=1`,
      cancel_url: `${kitUrl(token)}?canceled=1`,
      metadata,
      payment_intent_data: { metadata },
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    await onlyOpenCheckout(`ai-policy:${row.id}`, session.id);
    // The latest session; the webhook records the one actually paid.
    await prisma.aiPolicy.updateMany({ where: { id: row.id, status: "preview" }, data: { stripeSessionId: session.id, updatedAt: new Date() } });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[ai-policy/checkout]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: t("tools.policy.api.checkoutFailed") }, { status: 502 });
  }
}
