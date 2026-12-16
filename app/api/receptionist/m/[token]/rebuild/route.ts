import { NextRequest, NextResponse, after } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getT } from "@/lib/i18n/server";
import { findBotByToken } from "@/lib/receptionist/access";
import { buildBot } from "@/lib/receptionist/build";
import { dailyBuildCap, REBUILD_COOLDOWN_HOURS } from "@/lib/receptionist/config";

// POST: "Rebuild from my website", once a day. The assistant keeps answering
// from what it knew while the rebuild runs, and if the rebuild fails.

export const maxDuration = 300;

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const t = await getT();
  const { token } = await params;
  const bot = await findBotByToken(token);
  if (!bot) return NextResponse.json({ error: t("tools.rcp.err.notFound") }, { status: 404 });
  if (bot.status === "building") return NextResponse.json({ error: t("tools.rcp.err.building") }, { status: 409 });

  const since = (bot.lastRebuiltAt ?? bot.createdAt).getTime();
  if (Date.now() - since < REBUILD_COOLDOWN_HOURS * 3_600_000) {
    return NextResponse.json({ error: t("tools.rcp.err.rebuildCooldown") }, { status: 429 });
  }
  if (!(await checkRateLimit("rcp-build:global", dailyBuildCap(), 86_400_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.busy") }, { status: 503 });
  }

  // One conditional update: two clicks cannot start two rebuilds.
  const claimed = await prisma.receptionistBot.updateMany({
    where: { id: bot.id, status: { not: "building" }, OR: [{ lastRebuiltAt: null }, { lastRebuiltAt: bot.lastRebuiltAt }] },
    data: { status: "building", error: null, lastRebuiltAt: new Date(), updatedAt: new Date() },
  });
  if (claimed.count === 0) return NextResponse.json({ error: t("tools.rcp.err.building") }, { status: 409 });

  after(() => buildBot(bot.id));
  return NextResponse.json({ ok: true });
}
