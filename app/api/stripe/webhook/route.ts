import { SEAT_STATUSES } from "@/lib/events/statuses";
import { isReversed } from "@/lib/payments/guard";
import { headers } from "next/headers";
import { maskEmail } from "@/lib/log/redact";
import prisma from "@/lib/prisma";
import { alertCheckoutSale, alertInvoiceSale } from "@/lib/payments/sale-alert";
import { TRACK_MONTHLY_PRODUCT } from "@/lib/learn/track-monthly";
import { markTrackSubscriptionPastDue, upsertTrackSubscription } from "@/lib/learn/track-subscriptions";
import { confirmEventRegistration } from "@/lib/events/confirm";
import { handleChargeReversal } from "@/lib/payments/refunds";
import { groupNotePrefix, shareCharged } from "@/lib/events/seat-pricing";
import { sendOrderConfirmationEmail, sendAdminOrderAlert, sendSalesAlertEmail } from "@/lib/resend";
import { sendClientConfirmation, sendOwnerAlert } from "@/lib/booking/notify";
import { recordScholarshipPayment } from "@/lib/learn/scholarship/service";
import { DONATION_PRODUCT, markDonationCanceled, recordDonation, recordDonationRenewal } from "@/lib/learn/scholarship/donations";
import Stripe from "stripe";
import { createMeeting } from "@/lib/meeting-providers";
import stripe from "@/lib/stripe";
import { grantDownloadsForOrder } from "@/lib/shop/delivery";
import { activateMonitor, syncMonitorSubscription } from "@/lib/monitor/billing";
import { MONITOR_PRODUCT } from "@/lib/monitor/config";
import { upsertToolkitSubscription } from "@/lib/toolkit/billing";
import { TOOLKIT_PRODUCT } from "@/lib/toolkit/config";
import { markBlueprintPaid } from "@/lib/blueprint/billing";
import { SCANNER_PRODUCT } from "@/lib/scanner/config";
import { BLUEPRINT_PRODUCT } from "@/lib/blueprint/config";
import { recordTrackPurchase } from "@/lib/learn/purchases";
import { isTeamSubscription, markTeamPaymentFailed, syncTeamSubscription } from "@/lib/learn/team/service";
import { recordReferralPayment } from "@/lib/learn/referrals/service";
import { recordRedemption } from "@/lib/promotions/service";
import { upsertLearnSubscription } from "@/lib/learn/subscription-sync";
import { completePendingEnrollment } from "@/lib/learn/join/pending";
import { SPONSOR_PRODUCT, fulfillSponsorship, syncSponsoredSubscription } from "@/lib/learn/youth-sponsor";

const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com"
).replace(/\/$/, "");

export async function POST(req: Request) {
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.error("[stripe/webhook] STRIPE_WEBHOOK_SECRET is not set");
    return new Response("Webhook secret not configured", { status: 500 });
  }

  const body = await req.text();
  const headersList = await headers();
  const signature = headersList.get("stripe-signature");

  if (!signature) {
    return new Response("Missing stripe-signature header", { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("[stripe/webhook] Signature verification failed", err);
    return new Response("Webhook signature verification failed", { status: 400 });
  }

  // Always return 200 after signature check — Stripe will retry on 5xx.
  // Exception: a paid Learning Box track that could not be recorded answers
  // 500 so Stripe retries (recording is idempotent).
  let retry = false;
  const trackPurchase = (session: Stripe.Checkout.Session) =>
    handleTrackPurchase(session).catch((err) => {
      console.error("[stripe/webhook] Learn track purchase FAILED, asking Stripe to retry", err);
      retry = true;
    });
  try {
    // ── TIBLOGICS Learn subscription lifecycle ────────────────────────────
    if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted" ||
      event.type === "customer.subscription.created"
    ) {
      // Events can arrive out of order (an old "active" after "deleted"): the
      // subscription's state is read back from Stripe for every product, not
      // trusted from the event.
      const sub = await stripe.subscriptions
        .retrieve((event.data.object as Stripe.Subscription).id)
        .catch(() => event.data.object as Stripe.Subscription);
      if (sub.metadata?.product === "learn" && sub.metadata?.studentId) {
        await upsertLearnSubscription(sub).catch((err) => {
          console.error("[stripe/webhook] learn subscription sync FAILED, asking Stripe to retry", err instanceof Error ? err.message : err);
          retry = true;
        });
      }
      // ── One track on its own monthly plan ────────────────────────────────
      if (sub.metadata?.product === TRACK_MONTHLY_PRODUCT) {
        await upsertTrackSubscription(sub).catch((err) => {
          console.error("[stripe/webhook] track monthly sync FAILED, asking Stripe to retry", err);
          retry = true;
        });
      }
      if (sub.metadata?.product === MONITOR_PRODUCT) {
        await syncMonitorSubscription(sub);
      }
      // ── Instant AI Receptionist: plan and status ─────────────────────────
      if (sub.metadata?.product === "ai-receptionist") {
        const { syncReceptionistSubscription } = await import("@/lib/receptionist/billing");
        await syncReceptionistSubscription(sub).catch((err) => {
          console.error("[stripe/webhook] receptionist sync FAILED, asking Stripe to retry", err instanceof Error ? err.message : err);
          retry = true;
        });
      }
      // ── AI-Empowered Youth: a sponsor's monthly plan for a young person ──
      if (sub.metadata?.product === SPONSOR_PRODUCT) {
        await syncSponsoredSubscription(sub).catch((err) => {
          console.error("[stripe/webhook] youth sponsor sync FAILED, asking Stripe to retry", err instanceof Error ? err.message : err);
          retry = true;
        });
      }
      // ── Tilo Vision Scholarship: a monthly gift stopped ──────────────────
      if (sub.metadata?.product === DONATION_PRODUCT) await markDonationCanceled(sub);
      if (sub.metadata?.product === TOOLKIT_PRODUCT && sub.metadata?.studentId) {
        await upsertToolkitSubscription(sub);
      }
      // ── TIBLOGICS Learn team plan: seats, status, grace ──────────────────
      if (isTeamSubscription(sub.metadata)) {
        await syncTeamSubscription(sub).catch((err) => {
          console.error("[stripe/webhook] Learn team sync FAILED, asking Stripe to retry", err);
          retry = true;
        });
      }
    }

    // ── Refunds and chargebacks take back what was bought (lib/payments/refunds.ts)
    if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
      const obj = event.data.object as Stripe.Charge | Stripe.Dispute;
      const charge =
        event.type === "charge.refunded"
          ? (obj as Stripe.Charge)
          : await stripe.charges.retrieve(typeof (obj as Stripe.Dispute).charge === "string" ? ((obj as Stripe.Dispute).charge as string) : ((obj as Stripe.Dispute).charge as Stripe.Charge).id);
      await handleChargeReversal(event.type === "charge.refunded" ? "refund" : "dispute", charge);
      // Admin app alert: a dispute needs an answer within days.
      const dispute = event.type === "charge.dispute.created";
      const cents = dispute ? (obj as Stripe.Dispute).amount : charge.amount_refunded || charge.amount;
      void import("@/lib/admin/push/send")
        .then((m) =>
          m.pushAdminAlert({
            kind: "billing",
            title: dispute ? `Payment disputed: ${fmtAlertMoney(cents, charge.currency)}` : `Refund issued: ${fmtAlertMoney(cents, charge.currency)}`,
            body: dispute ? "Respond in Stripe before the deadline." : charge.description ?? "",
            href: "/admin_pro/revenue",
            tag: `${dispute ? "dispute" : "refund"}-${obj.id}`,
          }),
        )
        .catch(() => {});
    }

    // ── Tilo Vision Scholarship: each monthly gift renewal ─────────────────
    if (event.type === "invoice.paid") {
      await alertInvoiceSale(event.data.object as Stripe.Invoice);
      await recordDonationRenewal(event.data.object as Stripe.Invoice).catch((err) => {
        console.error("[stripe/webhook] donation renewal FAILED, asking Stripe to retry", err);
        retry = true;
      });
    }

    if (event.type === "invoice.payment_failed") {
      const invoice = event.data.object as Stripe.Invoice;
      // Newer API versions moved the field to parent.subscription_details.
      const rawInv = invoice as unknown as { subscription?: string | { id: string } | null; parent?: { subscription_details?: { subscription?: string } } };
      const subId =
        (typeof rawInv.subscription === "string" ? rawInv.subscription : rawInv.subscription?.id) ??
        rawInv.parent?.subscription_details?.subscription ??
        null;
      if (subId) {
        // Admin app alert: a renewal failed (Stripe retries; access has 7 days' grace).
        void import("@/lib/admin/push/send")
          .then((m) =>
            m.pushAdminAlert({
              kind: "billing",
              title: `Renewal failed: ${fmtAlertMoney(invoice.amount_due, invoice.currency)}`,
              body: "Stripe will retry. The subscriber keeps access for 7 days.",
              href: "/admin_pro/revenue",
              tag: `failed-${invoice.id}`,
            }),
          )
          .catch(() => {});
        // Team plans get the same 7-day grace (no-op for other subscriptions).
        await markTeamPaymentFailed(subId).catch((err) => console.error("[stripe/webhook] team payment_failed", err));
        await markTrackSubscriptionPastDue(subId).catch((err) => console.error("[stripe/webhook] track monthly payment_failed", err));
        const existing = await prisma.learnSubscription
          .findUnique({ where: { stripeSubscriptionId: subId } })
          .catch(() => null);
        if (existing && existing.status !== "canceled") {
          // 7-day read-only grace window (Part E1), started once. Every retry
          // failure fires this event again; restarting the window each time
          // would let an unpaid subscription keep access for the whole dunning
          // cycle instead of seven days.
          const keepGrace = existing.status === "past_due" && existing.graceUntil;
          await prisma.learnSubscription.update({
            where: { id: existing.id },
            data: {
              status: "past_due",
              graceUntil: keepGrace ? existing.graceUntil : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            },
          });
          console.log(`[stripe/webhook] Learn sub ${subId} → past_due (7-day grace)`);
        }
      }
    }

    // ── Learning Box one-time track purchase, paid later (bank debits etc.).
    // Card payments arrive as checkout.session.completed below; this event
    // only fires for delayed methods, and only if enabled on the endpoint.
    if (event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.metadata?.product === "learn-track") await trackPurchase(session);
      if (session.metadata?.product === DONATION_PRODUCT) await recordDonation(session).catch((err) => console.error("[stripe/webhook] donation (async)", err));
      // A sponsored youth place paid by a delayed method (idempotent).
      if (session.metadata?.product === SPONSOR_PRODUCT) {
        await fulfillSponsorship(session, (id) => stripe.subscriptions.retrieve(id)).catch((err) => {
          console.error("[stripe/webhook] youth sponsorship (async) FAILED, asking Stripe to retry", err instanceof Error ? err.message : err);
          retry = true;
        });
      }
      // Store orders, event seats and appointments paid later.
      await fulfillOneTimePurchases(session);
      await fulfilPaidProducts(session);
      await recordRedemption(session);
      await alertCheckoutSale(session);
    }

    // A paid booking's checkout expired unpaid: free its time slot.
    if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      const appointmentId = session.metadata?.appointmentId;
      if (appointmentId) {
        await prisma.appointment.updateMany({ where: { id: appointmentId, paymentStatus: "pending", status: "PENDING" }, data: { status: "CANCELLED", paymentStatus: "expired" } });
      }
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;

      // ── Promotions: a discounted checkout counts as a redemption once paid
      // (delayed methods are recorded on async_payment_succeeded above).
      // Idempotent per session; never throws.
      if (session.payment_status !== "unpaid") await recordRedemption(session);
      // Sales alert to sales@tiblogics.com (paid sessions only, once each).
      await alertCheckoutSale(session);

      // ── Learn subscription checkout ─────────────────────────────────────
      if (session.metadata?.product === "learn" && session.mode === "subscription") {
        const studentId = session.metadata.studentId || session.client_reference_id;
        const subId = typeof session.subscription === "string" ? session.subscription : null;
        if (studentId && subId) {
          const full = await stripe.subscriptions.retrieve(subId);
          await upsertLearnSubscription(full, studentId).catch((err) => {
            console.error("[stripe/webhook] learn subscription activation FAILED, asking Stripe to retry", err instanceof Error ? err.message : err);
            retry = true;
          });
          // Learning Box referral: a referred learner paid, the referrer earns a
          // pending reward (lib/learn/referrals). Never throws; idempotent.
          if (full.status === "active" || full.status === "trialing") {
            // One-page join flow: close the pending choice and send the
            // purchase-aware welcome if it was deferred (idempotent).
            await completePendingEnrollment(studentId, { kind: "monthly", track: session.metadata.returnTrack || null });
          }
          if (full.status === "active") {
            await recordReferralPayment({
              studentId,
              kind: "subscription",
              amountCents: session.amount_total,
              payerEmail: session.customer_details?.email ?? session.customer_email,
              customerId: typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
            });
          }
          console.log(`[stripe/webhook] ✓ Learn subscription active for student ${studentId}`);
        }
      }

      // ── One track on its own monthly plan: open it ──────────────────────
      if (session.metadata?.product === TRACK_MONTHLY_PRODUCT && session.mode === "subscription") {
        const studentId = session.metadata.studentId || session.client_reference_id;
        const subId = typeof session.subscription === "string" ? session.subscription : null;
        if (studentId && subId) {
          await stripe.subscriptions
            .retrieve(subId)
            .then(async (full) => {
              await upsertTrackSubscription(full, { studentId, trackId: session.metadata?.trackId });
              if (full.status === "active" || full.status === "trialing") {
                await completePendingEnrollment(studentId, { kind: "monthly", track: session.metadata?.trackSlug || null });
              }
              // Referral: this plan carries the welcome coupon too, so the
              // referrer earns their reward here as well (idempotent).
              if (full.status === "active") {
                await recordReferralPayment({
                  studentId,
                  kind: "subscription",
                  amountCents: session.amount_total,
                  payerEmail: session.customer_details?.email ?? session.customer_email,
                  customerId: typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
                });
              }
            })
            .catch((err) => {
              console.error("[stripe/webhook] track monthly activation FAILED, asking Stripe to retry", err);
              retry = true;
            });
        }
      }

      // ── Learn team plan checkout: activate the team ─────────────────────
      if (isTeamSubscription(session.metadata) && session.mode === "subscription") {
        const subId = typeof session.subscription === "string" ? session.subscription : null;
        if (subId) {
          await stripe.subscriptions
            .retrieve(subId)
            .then(async (full) => {
              await syncTeamSubscription(full, { teamId: session.metadata?.teamId, checkoutSessionId: session.id });
              const owner = session.metadata?.ownerStudentId || session.client_reference_id;
              if (owner && (full.status === "active" || full.status === "trialing")) await completePendingEnrollment(owner, { kind: "team" });
            })
            .catch((err) => {
              console.error("[stripe/webhook] Learn team activation FAILED, asking Stripe to retry", err);
              retry = true;
            });
        }
      }

      // ── Tilo Vision Scholarship fund: a gift (thank-you email once) ──────
      if (session.metadata?.product === DONATION_PRODUCT) {
        await recordDonation(session).catch((err) => {
          console.error("[stripe/webhook] donation FAILED, asking Stripe to retry", err);
          retry = true;
        });
      }

      // ── Learning Box: one track, one payment, lifetime access ────────────
      if (session.metadata?.product === "learn-track" && session.mode === "payment") {
        await trackPurchase(session);
      }

      // ── AI-Empowered Youth: a sponsored place (idempotent with the success URL)
      if (session.metadata?.product === SPONSOR_PRODUCT) {
        await fulfillSponsorship(session, (id) => stripe.subscriptions.retrieve(id)).catch((err) => {
          console.error("[stripe/webhook] youth sponsorship FAILED, asking Stripe to retry", err instanceof Error ? err.message : err);
          retry = true;
        });
      }

      // Blueprint, calculator plan, scanner report, AI agent report/kit/scan.
      await fulfilPaidProducts(session);

      // ── Toolkit Live / Compliance Guard checkout ─────────────────────────
      if (session.metadata?.product === TOOLKIT_PRODUCT && session.mode === "subscription") {
        const studentId = session.metadata.studentId || session.client_reference_id;
        const subId = typeof session.subscription === "string" ? session.subscription : null;
        if (studentId && subId) {
          await upsertToolkitSubscription(await stripe.subscriptions.retrieve(subId), studentId);
        }
      }

      // ── Readiness Monitor subscription checkout ──────────────────────────
      if (session.metadata?.product === MONITOR_PRODUCT && session.mode === "subscription") {
        const monitorId = session.metadata.monitorId || session.client_reference_id;
        const subId = typeof session.subscription === "string" ? session.subscription : null;
        if (monitorId && subId) {
          await activateMonitor(monitorId, await stripe.subscriptions.retrieve(subId));
        }
      }

      // ── Instant AI Receptionist subscription checkout ────────────────────
      if (session.metadata?.product === "ai-receptionist" && session.mode === "subscription") {
        const botId = session.metadata.botId || session.client_reference_id;
        const subId = typeof session.subscription === "string" ? session.subscription : null;
        if (botId && subId) {
          const { activateReceptionist } = await import("@/lib/receptionist/billing");
          await activateReceptionist(botId, await stripe.subscriptions.retrieve(subId));
        }
      }

      // ── Store orders, event seats and appointments ──────────────────────
      await fulfillOneTimePurchases(session);
    }
  } catch (error) {
    // Ask Stripe to send the event again: every step is claimed or idempotent,
    // and answering 200 here meant a customer who paid got nothing.
    console.error("[stripe/webhook] Event handling error, asking Stripe to retry", error);
    retry = true;
  }

  if (retry) return new Response("Not fully processed; retry", { status: 500 });
  return new Response("ok", { status: 200 });
}

// ── Learning Box track purchase ─────────────────────────────────────────────
// Only a paid session grants the track. Idempotent: the purchase is keyed on
// the Stripe session id and on (student, track), so a retried event inserts
// nothing. A failure throws so the outer handler logs it.
async function handleTrackPurchase(session: Stripe.Checkout.Session) {
  // no_payment_required: a code that covers the whole price (still a purchase).
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
    console.log(`[stripe/webhook] Learn track session ${session.id} not paid yet (${session.payment_status})`);
    return;
  }
  const studentId = session.metadata?.studentId || session.client_reference_id;
  const trackId = session.metadata?.trackId;
  if (!studentId || !trackId) {
    console.error(`[stripe/webhook] Learn track session ${session.id} missing studentId/trackId`);
    return;
  }
  const created = await recordTrackPurchase({
    studentId,
    trackId,
    amountCents: session.amount_total ?? 0,
    currency: session.currency ?? "usd",
    stripeSessionId: session.id,
    stripePaymentIntent:
      typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
  });
  console.log(`[stripe/webhook] Learn track ${trackId} for student ${studentId}: ${created ? "purchase recorded" : "already recorded"}`);
  // Tilo Vision Scholarship checkout: the scholarship track (throws, so Stripe retries).
  if (session.metadata?.scholarshipId) await recordScholarshipPayment(session);
  await completePendingEnrollment(studentId, { kind: "track", trackId });
  await recordReferralPayment({
    studentId,
    kind: "track",
    amountCents: session.amount_total,
    payerEmail: session.customer_details?.email ?? session.customer_email,
    customerId: typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
  });
}

// ── Store orders, event seats and appointments ─────────────────────────────
// Fulfilled only once the money is in (a delayed method arrives later as
// checkout.session.async_payment_succeeded, which calls this too), and only
// once per order, registration or appointment: each is claimed with a
// conditional update before any stock, email or meeting is touched.
async function fulfillOneTimePurchases(session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return;
  // Refunded before a late retry of this event: it stays taken back.
  if (await isReversed(session.id)) return;
  const appointmentId = session.metadata?.appointmentId;
  const registrationId = session.metadata?.registrationId;
  const orderId = session.metadata?.orderId;
  // ── Shop order payment ──────────────────────────────────────────────
  if (orderId) {
    const email = session.customer_details?.email ?? session.customer_email ?? "";
    const name = session.customer_details?.name ?? null;
    const phone = session.customer_details?.phone ?? null;
    const shipping = (session as unknown as { shipping_details?: unknown }).shipping_details ?? null;

    // Claim the order once: a repeated event (Stripe retries, or both
    // the completed and async events) changes nothing the second time.
    const claimed = await prisma.order.updateMany({
      // Only a pending order: "not paid" also matched an order the admin had
      // since refunded or cancelled, so a late Stripe retry turned it back on.
      where: { id: orderId, status: "pending" },
      data: {
        status: "paid",
        stripeSessionId: session.id,
        // What was actually charged (after any promotion).
        ...(typeof session.amount_total === "number" ? { total: session.amount_total } : {}),
        email,
        customerName: name,
        phone,
        ...(shipping ? { shippingAddress: JSON.parse(JSON.stringify(shipping)) } : {}),
      },
    });
    if (claimed.count === 0) {
      console.log(`[stripe/webhook] order ${orderId} already paid: nothing to do`);
      return;
    }
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });

    // Update inventory / sold counts (best-effort)
    const items = Array.isArray(order.items) ? (order.items as unknown as Array<{ productId: string; quantity: number }>) : [];
    // One read for every line item's stock, then the per-item updates go out
    // together. A missing row (or a failed read) leaves stock untracked for
    // that item, exactly as the old per-item `.catch(() => null)` did.
    const stockById = new Map<string, number | null>(
      (
        await prisma.product
          .findMany({
            where: { id: { in: items.map((it) => it.productId) } },
            select: { id: true, stock: true },
          })
          .catch(() => [])
      ).map((p) => [p.id, p.stock]),
    );
    // Two shoppers can pay for the last item at the same time (stock is
    // checked before checkout): tell sales when more was sold than was left.
    const short = items.filter((it) => { const s = stockById.get(it.productId); return s != null && s < it.quantity; });
    if (short.length) {
      await sendSalesAlertEmail(
        `⚠️ Sold more than in stock: order ${order.orderNumber}`,
        `<p>Order ${order.orderNumber} is paid, but ${short.length === 1 ? "one item was" : "some items were"} no longer in stock when the payment arrived.</p><ul>${short.map((it) => `<li>Product ${String(it.productId).replace(/[^A-Za-z0-9_-]/g, "")}: ${Number(it.quantity) || 0} bought, ${stockById.get(it.productId)} left</li>`).join("")}</ul><p>Restock, or offer a refund.</p>`,
      ).catch((err) => console.error("[stripe/webhook] oversold alert", err instanceof Error ? err.message : err));
    }
    await Promise.all(
      items.map((it) => {
        const stock = stockById.get(it.productId) ?? null;
        return prisma.product.update({
          where: { id: it.productId },
          data: {
            soldCount: { increment: it.quantity },
            ...(stock != null ? { stock: { decrement: Math.min(stock, it.quantity) } } : {}),
          },
        }).catch((err) => console.error("[stripe/webhook] product update", err));
      }),
    );

    if (email) {
      // Mark any saved cart for this shopper as recovered (stops reminders)
      prisma.abandonedCart
        .updateMany({ where: { email: email.toLowerCase(), recoveredAt: null }, data: { recoveredAt: new Date() } })
        .catch((err) => console.error("[stripe/webhook] cart recover", err));

      // Digital delivery. Grants are minted here — after payment settles —
      // so a grant existing is itself proof of purchase. Idempotent, so a
      // Stripe retry does not issue a second set of tokens.
      // Retried a few times: the order is already claimed, so a Stripe retry
      // of this event would not come back here. If it still fails, the sales
      // inbox is told so the links can be sent by hand.
      let grants: Awaited<ReturnType<typeof grantDownloadsForOrder>> = [];
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          grants = await grantDownloadsForOrder(order.id, email);
          break;
        } catch (err) {
          console.error(`[stripe/webhook] download grants FAILED (attempt ${attempt}):`, err);
          if (attempt === 3) {
            await sendSalesAlertEmail(
              `Order ${order.orderNumber}: download links not created`,
              `<p>Order ${order.orderNumber} is paid, but its download links could not be created. Please send the files to the customer by hand.</p>`,
            ).catch(() => {});
          } else await new Promise((r) => setTimeout(r, 1500 * attempt));
        }
      }

      sendOrderConfirmationEmail({
        email,
        customerName: name,
        orderNumber: order.orderNumber,
        items,
        total: order.total,
        currency: order.currency,
        downloads: grants.map((g) => ({
          name: g.productName,
          url: `${SITE_URL}/api/shop/download/${g.token}`,
          format: g.fileFormat,
          expiresAt: g.expiresAt,
        })),
      }).catch((err) => console.error("[stripe/webhook] order email FAILED:", err instanceof Error ? err.message : err));
    }
    sendAdminOrderAlert({
      orderNumber: order.orderNumber,
      email,
      customerName: name,
      total: order.total,
      currency: order.currency,
      itemCount: items.reduce((n, i) => n + (i.quantity || 0), 0),
    }).catch((err) => console.error("[stripe/webhook] admin order alert FAILED:", err instanceof Error ? err.message : err));
  }

  // ── Event registration payment ──────────────────────────────────────
  if (registrationId) {
    // "cancelled" too: a buyer who pressed Back on Stripe (which cancels the
    // registration) and then paid on the still-open checkout gets their seat.
    const claimedReg = await prisma.eventRegistration.updateMany({
      where: { id: registrationId, status: { in: ["pending", "waitlisted", "cancelled"] } },
      data: { status: "paid", stripeSessionId: session.id },
    });
    if (claimedReg.count === 0) {
      console.log(`[stripe/webhook] registration ${registrationId} already paid: nothing to do`);
      return;
    }
    // The extra seats of a group booking are paid for by the same checkout.
    const primary = await prisma.eventRegistration.findUnique({ where: { id: registrationId }, select: { confirmationNumber: true } });
    if (primary?.confirmationNumber) {
      await prisma.eventRegistration.updateMany({
        where: { notes: { startsWith: groupNotePrefix(primary.confirmationNumber) }, status: { in: ["pending", "cancelled"] } },
        data: { status: "paid", stripeSessionId: session.id },
      });
    }
    // Each seat records its share of what was charged (after any promotion),
    // so the seats of a booking add up to the payment in finance.
    if (typeof session.amount_total === "number") {
      const rows = await prisma.eventRegistration.findMany({ where: { stripeSessionId: session.id }, select: { id: true, price: true }, orderBy: { createdAt: "asc" } });
      const ordered = [...rows.filter((r) => r.id === registrationId), ...rows.filter((r) => r.id !== registrationId)];
      const parts = shareCharged(session.amount_total, ordered.map((r) => r.price));
      await Promise.all(ordered.map((r, i) => (parts[i] === r.price ? null : prisma.eventRegistration.update({ where: { id: r.id }, data: { price: parts[i] } }))));
    }
    // Admin alert and the welcome email to every seat.
    await confirmEventRegistration(registrationId);
    // Two buyers can pay for the last seats at the same time (capacity is
    // checked before checkout): tell sales when an event ends up overbooked.
    const reg = await prisma.eventRegistration.findUnique({ where: { id: registrationId }, select: { eventSlug: true, eventName: true } });
    if (reg) {
      const ev = await prisma.event.findUnique({ where: { slug: reg.eventSlug }, select: { capacity: true, spots: true } }).catch(() => null);
      const limit = ev?.spots ?? ev?.capacity;
      if (limit) {
        const seats = await prisma.eventRegistration.count({ where: { eventSlug: reg.eventSlug, status: { in: SEAT_STATUSES } } });
        if (seats > limit) {
          const { sendSalesAlertEmail } = await import("@/lib/resend");
          const safe = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
          await sendSalesAlertEmail(
            `⚠️ Overbooked: ${reg.eventName}`,
            `<p>${safe(reg.eventName)} now has <strong>${seats} paid seats for ${limit}</strong>: two buyers paid for the last seats at the same time.</p><p>Add a seat or offer a refund or a later date.</p>`,
          ).catch((err) => console.error("[stripe/webhook] overbooking alert", err instanceof Error ? err.message : err));
        }
      }
    }
  }

  if (appointmentId) {
    // Claim the appointment first, so a repeated event never books a
    // second meeting or sends the emails twice.
    const claimedAppt = await prisma.appointment.updateMany({
      where: { id: appointmentId, paymentStatus: "pending" },
      data: { paymentStatus: "paid", stripeSessionId: session.id },
    });
    if (claimedAppt.count === 0) {
      console.log(`[stripe/webhook] appointment ${appointmentId} already paid: nothing to do`);
      return;
    }
    // Auto-create meeting link on payment confirmation
    const appt = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    let meetingLink: string | null = null;
    if (appt) {
      meetingLink = await createMeeting({
        serviceType: appt.serviceType,
        date: appt.date,
        timeSlot: appt.timeSlot,
        timezone: appt.timezone,
        serviceDuration: appt.serviceDuration,
        firstName: appt.firstName,
        lastName: appt.lastName,
      });
    }

    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: "CONFIRMED",
        stripePaymentId: session.payment_intent as string,
        stripeSessionId: session.id,
        paymentStatus: "paid",
        confirmedAt: new Date(),
        zoomLink: meetingLink,
      },
    });

    // The client's confirmation (with "Will you attend?" and the calendar
    // invite) and the owner's alert, at once (lib/booking/notify.ts).
    await Promise.allSettled([
      sendClientConfirmation(updated).catch((err) => console.error("[booking] client confirmation", err)),
      sendOwnerAlert(updated),
    ]);
  }
}

/**
 * The one-time products paid at checkout: on checkout.session.completed
 * (cards) and on checkout.session.async_payment_succeeded (bank debits and
 * other delayed methods, which arrive "unpaid" first). Each handler checks
 * the payment and claims its record once, so calling it twice is harmless.
 */
async function fulfilPaidProducts(session: Stripe.Checkout.Session): Promise<void> {
  if (await isReversed(session.id)) return;
  // ── Automation Blueprint (one-time) ──────────────────────────────────
  if (session.metadata?.product === BLUEPRINT_PRODUCT && session.metadata.blueprintId) {
    await markBlueprintPaid(session.metadata.blueprintId, session);
  }

  // ── AI Product Cost Calculator: Full Plan (one-time) ─────────────────
  if (session.metadata?.product === "calculator-plan" && session.metadata.passId) {
    const { markPlanPaid } = await import("@/lib/calculator/plan");
    await markPlanPaid(session);
  }

  // ── Website scanner: full report (one-time) ──────────────────────────
  if (session.metadata?.product === SCANNER_PRODUCT && session.metadata.leadId && session.mode === "payment") {
    const { markReportPaid } = await import("@/lib/scanner/unlock");
    await markReportPaid(session.metadata.leadId, session);
  }

  // ── AI Agent Readiness: report or kit (one-time) ─────────────────────
  if (session.metadata?.product === "agent-ready" && session.metadata.scanId && session.mode === "payment") {
    const { markPaid } = await import("@/lib/agent-ready/service");
    await markPaid(session);
  }
  // ── AI Answer Tracker: full report (one-time) ────────────────────────
  if (session.metadata?.product === "ai-answers" && session.metadata.checkId && session.mode === "payment") {
    const { markAnswersPaid } = await import("@/lib/answers/billing");
    await markAnswersPaid(session);
  }

  // ── AI Policy & Team Readiness Kit (one-time) ────────────────────────
  if (session.metadata?.product === "ai-policy" && session.metadata.policyId && session.mode === "payment") {
    const { markPolicyPaid } = await import("@/lib/policy/billing");
    await markPolicyPaid(session);
  }

  // A paid new scan: run it now too, so the report exists even if the
  // buyer never comes back from Stripe (once per payment).
  if (session.metadata?.product === "agent-ready" && session.metadata.buy === "scan" && session.mode === "payment") {
    // Not awaited: a scan takes up to 25 s and Stripe wants a prompt answer.
    const { runPaidScan } = await import("@/lib/agent-ready/service");
    void runPaidScan(session).catch((err) => console.error("[stripe/webhook] agent-ready scan", err instanceof Error ? err.message : err));
  }
}

/** "$25" for an alert line. */
function fmtAlertMoney(cents: number | null | undefined, currency: string | null | undefined): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: (currency || "usd").toUpperCase(), maximumFractionDigits: 0 }).format((cents ?? 0) / 100);
  } catch {
    return `$${Math.round((cents ?? 0) / 100)}`;
  }
}
