import { NextRequest, NextResponse } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { scanByToken } from "@/lib/agent-ready/service";
import { ensureShare, shareById, shareCopy, shareImageUrl, shareUrl, SHARE_UTM } from "@/lib/agent-ready/share";

// The report's "Share your score" (80 and above): the public card's link,
// image and post text. Whoever holds the report link may share it; the card
// shows only the site and the score.

const SITE = (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com").replace(/\/$/, "");

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const locale = await getLocale();
  const t = translatorFor(locale);
  if (!(await checkRateLimit(`agent-ready-share:${clientIp(req.headers)}`, 60, 3_600_000))) {
    return NextResponse.json({ error: t("tools.agent.err.rate") }, { status: 429 });
  }
  const row = await scanByToken((await params).token);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const id = await ensureShare(row, locale);
  const card = id ? await shareById(id) : null;
  if (!card) return NextResponse.json({ error: t("tools.agent.share.tooLow") }, { status: 409 });
  const copy = shareCopy(t, card);
  return NextResponse.json({
    // Tagged so Analytics shows visits from shared cards under their own source.
    url: `${shareUrl(SITE, card.id)}?${SHARE_UTM}`,
    image: shareImageUrl(card.id),
    square: shareImageUrl(card.id, "square"),
    post: copy.post,
    title: copy.title,
    tryUrl: `${SITE}/tools/ai-agent-ready?${SHARE_UTM}`,
  });
}
