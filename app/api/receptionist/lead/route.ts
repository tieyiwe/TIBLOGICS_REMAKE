import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "crypto";
import prisma from "@/lib/prisma";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { chatLangOf, chatT } from "@/lib/receptionist/chat-langs";
import { findBotByPublicId } from "@/lib/receptionist/access";
import { ChatMessage } from "@/lib/receptionist/chat";
import { isLiveBot } from "@/lib/receptionist/config";

/** Lead emails across all bots per day: a ceiling, so the form can never become a mail cannon. */
const LEAD_EMAILS_PER_DAY = 500;
import { LEADS_PER_BOT_DAY, LEADS_PER_IP_HOUR, MAX_HISTORY } from "@/lib/receptionist/config";
import { parseSettings } from "@/lib/receptionist/knowledge";
import { sendLeadEmail } from "@/lib/receptionist/email";
import { PUBLIC_ID_RE } from "@/lib/receptionist/token";

// POST { bot, name?, contact, message?, transcript }: a visitor leaves their
// details for the business. Stored with the recent conversation and emailed
// to the owner (their lead email, else the email they built with), in the
// owner's language. 5 an hour per visitor address, 40 a day per bot.

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const PHONE = /^\+?[\d\s().-]{6,30}$/;

/** One line: the name and contact end up in an email subject and Reply-To. */
const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();

const Body = z.object({
  bot: z.string().regex(PUBLIC_ID_RE),
  name: z.string().max(100).optional().default("").transform(oneLine),
  contact: z
    .string()
    .max(200)
    .transform(oneLine)
    .refine((v) => v.length >= 5 && (EMAIL.test(v) || (PHONE.test(v) && (v.match(/\d/g)?.length ?? 0) >= 6))),
  message: z.string().trim().max(1000).optional().default(""),
  transcript: z.array(ChatMessage).max(40).optional().default([]),
  /** Honeypot: people never see it. */
  website: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const siteLocale = await getLocale();
  const rawBody = (await req.clone().json().catch(() => null)) as { lang?: unknown } | null;
  const leadLang = chatLangOf(rawBody?.lang, siteLocale === "fr" ? "fr" : "en");
  const t = leadLang === "en" || leadLang === "fr" ? translatorFor(leadLang) : chatT(leadLang);
  const ip = clientIp(req.headers);

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const contactIssue = parsed.error.issues.some((i) => i.path[0] === "contact");
    return NextResponse.json({ error: t(contactIssue ? "tools.rcp.err.contact" : "tools.rcp.err.invalid") }, { status: 400 });
  }
  const d = parsed.data;
  if (d.website) return NextResponse.json({ ok: true }); // a bot filled the hidden field
  // After the checks: a mistyped number must not use up the visitor's tries.
  if (!(await checkRateLimit(`rcp-lead:${ip}`, LEADS_PER_IP_HOUR, 3_600_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.leadLimit") }, { status: 429 });
  }

  const bot = await findBotByPublicId(d.bot);
  if (!bot || !bot.knowledge) return NextResponse.json({ error: t("tools.rcp.err.notFound") }, { status: 404 });
  if (!(await checkRateLimit(`rcp-lead-bot:${bot.id}`, LEADS_PER_BOT_DAY, 86_400_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.leadLimit") }, { status: 429 });
  }

  const transcript = d.transcript.slice(-MAX_HISTORY).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
  const lead = await prisma.receptionistLead.create({
    data: {
      id: randomUUID(),
      botId: bot.id,
      name: d.name || null,
      contact: d.contact,
      message: d.message || null,
      transcript,
    },
    select: { id: true },
  });

  // Emails go only to paying (live) bots' owners: a demo bot's address was
  // never verified, so anyone could otherwise make us email any address.
  // Demo leads are kept and shown on the owner's manage page.
  const to = isLiveBot(bot) ? parseSettings(bot.settings).leadEmail || bot.ownerEmail : null;
  if (to && (await checkRateLimit("rcp-lead-email:global", LEAD_EMAILS_PER_DAY, 86_400_000))) {
    try {
      await sendLeadEmail({
        to,
        locale: bot.locale === "fr" ? "fr" : "en",
        business: bot.businessName ?? "",
        domain: bot.domain,
        lead: { name: d.name || null, contact: d.contact, message: d.message || null },
        transcript,
      });
      await prisma.receptionistLead.update({ where: { id: lead.id }, data: { notifiedAt: new Date() } });
    } catch (err) {
      console.error("[receptionist/lead] email failed", bot.id, err instanceof Error ? err.message : err);
    }
  }
  return NextResponse.json({ ok: true });
}
