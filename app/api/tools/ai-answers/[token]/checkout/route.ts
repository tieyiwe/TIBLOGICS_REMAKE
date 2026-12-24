import { onlyOpenCheckout } from "@/lib/payments/guard";
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import stripe from "@/lib/stripe";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { CheckoutInput } from "@/lib/answers/schema";
import { reportPriceCents, SITE } from "@/lib/answers/config";
import { findCheckByToken } from "@/lib/answers/service";
import { hashIp, hashToken, newToken, resultPath } from "@/lib/answers/token";
import { ANSWERS_PRODUCT } from "@/lib/answers/billing";

// The full report: POST { email, questions[] } from a finished free check's
// page opens a one-time Stripe Checkout. A draft report row is written first
// (same business and place as the free check, the price quoted stored with
// it); the webhook marks it paid and starts the run. The price comes from
// server configuration, never the request.

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const locale = await getLocale();
  const t = translatorFor(locale);
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`answers-checkout:${ip}`, 10, 3_600_000))) {
    return NextResponse.json({ error: t("tools.answers.err.rate") }, { status: 429 });
  }
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: t("tools.answers.err.paymentsOff") }, { status: 503 });

  const { token } = await params;
  const source = await findCheckByToken(token);
  if (!source) return NextResponse.json({ error: t("tools.answers.err.notFound") }, { status: 404 });
  if (source.kind !== "free" || source.status !== "done") {
    return NextResponse.json({ error: t("tools.answers.err.notReady") }, { status: 409 });
  }

  const parsed = CheckoutInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path?.[0] ?? "");
    return NextResponse.json({ error: t(field === "email" ? "tools.answers.err.field.email" : "tools.answers.err.field.questions"), field }, { status: 400 });
  }
  const questions = [...new Map(parsed.data.questions.map((q) => [q.toLowerCase(), q])).values()];
  const price = reportPriceCents();

  const id = randomUUID();
  const reportToken = newToken();
  await prisma.answerCheck.create({
    data: {
      id,
      tokenHash: hashToken(reportToken),
      kind: "full",
      status: "draft",
      locale,
      business: source.business,
      website: source.website,
      location: source.location,
      category: source.category,
      questions,
      email: parsed.data.email,
      ipHash: hashIp(ip),
      parentId: source.id,
      summary: { expectedCents: price },
    },
  });

  const metadata = { product: ANSWERS_PRODUCT, checkId: id };
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: price,
            product_data: {
              name: t("tools.answers.stripe.name"),
              description: t("tools.answers.stripe.desc", { business: source.business.slice(0, 100), n: questions.length }),
            },
          },
        },
      ],
      customer_email: parsed.data.email,
      client_reference_id: id,
      locale: locale === "fr" ? "fr" : "auto",
      // The report's own private page; it confirms the payment on return.
      success_url: `${SITE()}${resultPath(reportToken)}?paid=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITE()}${resultPath(token)}?canceled=1`,
      metadata,
      payment_intent_data: { metadata },
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    await onlyOpenCheckout(`ai-answers:${source.id}`, session.id);
    await prisma.answerCheck.update({ where: { id }, data: { stripeSessionId: session.id, updatedAt: new Date() } });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[answers/checkout]", err instanceof Error ? err.message : err);
    await prisma.answerCheck.delete({ where: { id } }).catch(() => {});
    return NextResponse.json({ error: t("tools.answers.err.checkoutFailed") }, { status: 502 });
  }
}
