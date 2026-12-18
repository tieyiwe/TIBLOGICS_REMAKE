import { NextRequest, NextResponse } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { checkMemoryRateLimit } from "@/lib/rate-limit";
import { findBotByPublicId } from "@/lib/receptionist/access";
import { effectiveKnowledge, parseKnowledge, parseSettings, publicContact } from "@/lib/receptionist/knowledge";

// GET: a bot's build status, for the page polling while it builds. Only what
// the chat itself shows (name, greeting, the business's own public contact
// details) — the public id is in the embed code, so nothing private here.

export async function GET(req: NextRequest, { params }: { params: Promise<{ publicId: string }> }) {
  const ip = clientIp(req.headers);
  if (!checkMemoryRateLimit(`rcp-status:${ip}`, 200, 600_000)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const { publicId } = await params;
  const bot = await findBotByPublicId(publicId);
  if (!bot) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const k = parseKnowledge(bot.knowledge);
  const eff = k ? effectiveKnowledge(k, parseSettings(bot.settings), bot.businessName ?? bot.domain) : null;
  return NextResponse.json(
    {
      status: bot.status,
      error: bot.status === "failed" ? bot.error : null,
      businessName: bot.businessName ?? bot.domain,
      domain: bot.domain,
      greeting: eff?.greeting ?? "",
      contact: publicContact(k),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
