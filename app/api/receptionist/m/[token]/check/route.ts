import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getT } from "@/lib/i18n/server";
import { findBotByToken } from "@/lib/receptionist/access";
import { isLiveBot } from "@/lib/receptionist/config";
import { findOnSite } from "@/lib/receptionist/crawl";
import { rememberSeen } from "@/lib/receptionist/widget";

// POST: "Check my website". Reads the home page of the bot's own site (never
// an address from the request) and looks for its chat line.
//   { result: "found" | "missing" | "unreachable" }

export const maxDuration = 30;

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const t = await getT();
  const { token } = await params;
  const bot = await findBotByToken(token);
  if (!bot) return NextResponse.json({ error: t("tools.rcp.err.notFound") }, { status: 404 });
  if (!isLiveBot(bot)) return NextResponse.json({ error: t("tools.rcp.install.notLive") }, { status: 409 });
  if (!(await checkRateLimit(`rcp-check:${bot.id}`, 20, 3_600_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.slowDown") }, { status: 429 });
  }
  const result = await findOnSite(bot.website, bot.publicId);
  if (result === "found") await rememberSeen(bot.publicId, bot.domain);
  return NextResponse.json({ result });
}
