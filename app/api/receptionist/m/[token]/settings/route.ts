import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getT } from "@/lib/i18n/server";
import { findBotByToken } from "@/lib/receptionist/access";
import { SettingsInput } from "@/lib/receptionist/knowledge";
import { forgetFrame } from "@/lib/receptionist/frame";
import { forgetWidget } from "@/lib/receptionist/widget";

// POST { greeting, hoursOverride, leadEmail, extraFaqs }: the owner's edits.
// The manage token in the path is the credential.

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const t = await getT();
  const { token } = await params;
  const bot = await findBotByToken(token);
  if (!bot) return NextResponse.json({ error: t("tools.rcp.err.notFound") }, { status: 404 });
  if (!(await checkRateLimit(`rcp-edit:${bot.id}`, 30, 3_600_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.slowDown") }, { status: 429 });
  }
  const parsed = SettingsInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    const key = field === "leadEmail" ? "tools.rcp.err.email" : field === "sites" ? "tools.rcp.err.site" : field === "facts" && parsed.error.issues[0]?.path[1] === "contact" ? "tools.rcp.err.contactFacts" : "tools.rcp.err.settings";
    return NextResponse.json({ error: t(key) }, { status: 400 });
  }
  await prisma.receptionistBot.update({ where: { id: bot.id }, data: { settings: { ...parsed.data, ...(typeof (bot.settings as { seenOn?: unknown } | null)?.seenOn === "string" ? { seenOn: (bot.settings as { seenOn: string }).seenOn } : {}) }, updatedAt: new Date() } });
  forgetFrame(bot.publicId);
  forgetWidget(bot.publicId);
  return NextResponse.json({ ok: true, settings: parsed.data });
}
