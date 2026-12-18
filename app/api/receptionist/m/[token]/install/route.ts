import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getT } from "@/lib/i18n/server";
import { findBotByToken } from "@/lib/receptionist/access";
import { chatLink, embedCode, isLiveBot } from "@/lib/receptionist/config";
import { parseSettings } from "@/lib/receptionist/knowledge";

// POST: "Install it for me". One click by the owner of a live receptionist
// files a ready-to-act request with the TIBLOGICS team (Service requests in
// the admin, which also sends the team an alert): the website, the embed
// line and the owner's address. Once a day per bot.
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const t = await getT();
  const { token } = await params;
  const bot = await findBotByToken(token);
  if (!bot) return NextResponse.json({ error: t("tools.rcp.err.notFound") }, { status: 404 });
  if (!isLiveBot(bot)) return NextResponse.json({ error: t("tools.rcp.install.notLive") }, { status: 409 });
  if (!(await checkRateLimit(`rcp-install:${bot.id}`, 1, 86_400_000))) {
    return NextResponse.json({ ok: true, already: true });
  }
  const email = (parseSettings(bot.settings).leadEmail || bot.ownerEmail || "").trim().toLowerCase();
  const name = (bot.businessName || bot.domain).slice(0, 100);
  await prisma.serviceRequest.create({
    data: {
      firstName: name,
      lastName: "(AI Receptionist)",
      email: email || "unknown@tiblogics.com",
      company: name.slice(0, 200),
      service: "AI Receptionist: install on website",
      description: [
        `Please install the live AI Receptionist on ${bot.website} for this customer.`,
        `Embed line (just before </body> on every page):`,
        embedCode(bot.publicId),
        `Chat link (works without installing): ${chatLink(bot.publicId)}`,
        `Customer contact: ${email || "no email on file"}. Their site language: ${bot.locale}.`,
      ].join("\n"),
      status: "NEW",
    },
  });
  return NextResponse.json({ ok: true });
}
