import { NextRequest, NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { findBotByToken } from "@/lib/receptionist/access";
import { isLiveBot } from "@/lib/receptionist/config";
import { activateReceptionist, RECEPTIONIST_PRODUCT } from "@/lib/receptionist/billing";
import { forgetFrame } from "@/lib/receptionist/frame";
import { forgetWidget } from "@/lib/receptionist/widget";

// POST { session }: back from the payment page. Usually the webhook has
// already switched the assistant on; when it is late, this asks Stripe about
// that checkout directly. Everything is read from Stripe, nothing is taken
// from the request but the session's id, and the session must be this bot's.

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const { token } = await params;
  const bot = await findBotByToken(token);
  if (!bot) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (isLiveBot(bot)) return NextResponse.json({ live: true });
  const body = (await req.json().catch(() => null)) as { session?: unknown } | null;
  const id = typeof body?.session === "string" && /^cs_[A-Za-z0-9_]{5,200}$/.test(body.session) ? body.session : null;
  if (!id || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ live: false });
  if (!(await checkRateLimit(`rcp-confirm:${bot.id}`, 20, 3_600_000))) return NextResponse.json({ live: false }, { status: 429 });
  try {
    const s = await stripe.checkout.sessions.retrieve(id);
    const mine = s.metadata?.product === RECEPTIONIST_PRODUCT && s.metadata?.botId === bot.id;
    const subId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id;
    if (!mine || s.status !== "complete" || !subId) return NextResponse.json({ live: false });
    // Activation reads the subscription's own status, so an old session
    // cannot revive a canceled one.
    await activateReceptionist(bot.id, await stripe.subscriptions.retrieve(subId));
    forgetFrame(bot.publicId);
    forgetWidget(bot.publicId);
    const now = await findBotByToken(token);
    return NextResponse.json({ live: !!now && isLiveBot(now) });
  } catch (err) {
    console.error("[receptionist/confirm]", bot.id, err instanceof Error ? err.message : err);
    return NextResponse.json({ live: false });
  }
}
