import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { isAiBudgetError } from "@/lib/claude";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { chatLangOf, chatT, type ChatLang } from "@/lib/receptionist/chat-langs";
import { findBotByPublicId } from "@/lib/receptionist/access";
import { ChatMessage, chatReply, type ChatReply, chatReplyStream, normaliseHistory } from "@/lib/receptionist/chat";
import {
  DEMO_MESSAGES_PER_BOT, DEMO_MESSAGES_PER_IP_DAY, isLiveBot, LIVE_MESSAGES_PER_IP_HOUR, MAX_USER_MESSAGE, monthKeyOf, monthlyMessageCap,
} from "@/lib/receptionist/config";
import { effectiveKnowledge, parseKnowledge, parseSettings, publicContact } from "@/lib/receptionist/knowledge";
import { PUBLIC_ID_RE, hashManageToken, looksLikeManageToken } from "@/lib/receptionist/token";
import { timingSafeEqual } from "crypto";

/** Per visitor per bot per day, and per bot per hour, on live bots (a cap on draining a customer's month). */
const LIVE_PER_IP_BOT_DAY = 50;
const LIVE_PER_BOT_HOUR = 250;

function ownsBot(token: string | undefined, manageHash: string): boolean {
  if (!token || !looksLikeManageToken(token)) return false;
  const a = Buffer.from(hashManageToken(token));
  const b = Buffer.from(manageHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

// POST { bot, surface, messages }: one reply from a business's assistant.
//
// surface "demo": our page or the owner's manage page. A demo bot gets 30
// messages in all, and each visitor address 30 a day. A live bot answers
// here too, counted against its month.
// surface "embed": the chat on the customer's site (/receptionist/[id]).
// Only a live bot with a paid-up subscription answers, up to
// RECEPTIONIST_MONTHLY_MESSAGES a month, and 60 an hour per visitor address.

export const maxDuration = 60;

const Body = z.object({
  bot: z.string().regex(PUBLIC_ID_RE),
  surface: z.enum(["demo", "embed"]),
  messages: z.array(ChatMessage).min(1).max(40),
  /** The owner's manage token: lets the owner try a live bot from the manage page. */
  manage: z.string().max(100).optional(),
  /** The chat window's language (the visitor's browser): en, fr, es, de, zh. */
  lang: z.string().max(10).optional(),
  /** Send the reply as it is written (one JSON object per line). */
  stream: z.boolean().optional(),
});

async function takeMonthly(id: string, cap: number): Promise<boolean> {
  const mk = monthKeyOf();
  const rows = await prisma.$queryRaw<Array<{ n: number }>>`
    UPDATE "ReceptionistBot"
    SET "monthMessages" = CASE WHEN "monthKey" = ${mk} THEN "monthMessages" + 1 ELSE 1 END, "monthKey" = ${mk}
    WHERE "id" = ${id} AND ("monthKey" IS DISTINCT FROM ${mk} OR "monthMessages" < ${cap})
    RETURNING "monthMessages" AS n`;
  return rows.length > 0;
}

async function giveBackMonthly(id: string) {
  const mk = monthKeyOf();
  await prisma.$executeRaw`UPDATE "ReceptionistBot" SET "monthMessages" = GREATEST("monthMessages" - 1, 0) WHERE "id" = ${id} AND "monthKey" = ${mk}`.catch(() => {});
}

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const locale = await getLocale();
  // Answers to visitors use the chat window's language; the demo on our own
  // pages uses the site's language (English or French).
  const rawBody = await req.clone().json().catch(() => null) as { lang?: unknown; surface?: unknown } | null;
  const chatLang = rawBody?.surface === "embed" ? chatLangOf(rawBody?.lang, locale === "fr" ? "fr" : "en") : (locale === "fr" ? "fr" : "en");
  const t = chatLang === "en" || chatLang === "fr" ? translatorFor(chatLang) : chatT(chatLang);
  const ip = clientIp(req.headers);

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: t("tools.rcp.err.invalid") }, { status: 400 });
  const { surface } = parsed.data;
  const last = parsed.data.messages[parsed.data.messages.length - 1];
  if (last.role !== "user" || last.content.length > MAX_USER_MESSAGE) {
    return NextResponse.json({ error: t("tools.rcp.err.tooLong", { n: MAX_USER_MESSAGE }) }, { status: 400 });
  }
  const history = normaliseHistory(parsed.data.messages);
  if (!history) return NextResponse.json({ error: t("tools.rcp.err.invalid") }, { status: 400 });

  const bot = await findBotByPublicId(parsed.data.bot);
  if (!bot) return NextResponse.json({ error: t("tools.rcp.err.notFound") }, { status: 404 });
  const knowledge = parseKnowledge(bot.knowledge);
  if (!knowledge) return NextResponse.json({ error: t("tools.rcp.err.notReady"), code: "not_ready" }, { status: 409 });
  const settings = parseSettings(bot.settings);
  const k = effectiveKnowledge(knowledge, settings, bot.businessName ?? bot.domain);
  const contact = publicContact(k);

  const live = isLiveBot(bot);
  if (surface === "embed" && !live) {
    return NextResponse.json({ error: t("tools.rcp.chat.unavailable"), code: "unavailable", contact }, { status: 403 });
  }
  // A live bot's messages are the customer's paid allowance: besides its own
  // site (the embed), only its owner (manage page) may chat with it.
  if (live && surface === "demo" && !ownsBot(parsed.data.manage, bot.manageHash)) {
    return NextResponse.json({ error: t("tools.rcp.chat.unavailable"), code: "unavailable", contact }, { status: 403 });
  }

  if (live) {
    if (
      !(await checkRateLimit(`rcp-live-day:${bot.id}:${ip}`, LIVE_PER_IP_BOT_DAY, 86_400_000)) ||
      !(await checkRateLimit(`rcp-live-bot:${bot.id}`, LIVE_PER_BOT_HOUR, 3_600_000))
    ) {
      return NextResponse.json({ error: t("tools.rcp.err.slowDown"), code: "rate" }, { status: 429 });
    }
    if (!(await checkRateLimit(`rcp-live:${bot.id}:${ip}`, LIVE_MESSAGES_PER_IP_HOUR, 3_600_000))) {
      return NextResponse.json({ error: t("tools.rcp.err.slowDown"), code: "rate" }, { status: 429 });
    }
    if (!(await takeMonthly(bot.id, monthlyMessageCap()))) {
      return NextResponse.json({ error: t("tools.rcp.chat.capped"), code: "capped", contact }, { status: 429 });
    }
  } else {
    if (!(await checkRateLimit(`rcp-demo:${ip}`, DEMO_MESSAGES_PER_IP_DAY, 86_400_000))) {
      return NextResponse.json({ error: t("tools.rcp.err.demoIp"), code: "rate" }, { status: 429 });
    }
    const took = await prisma.receptionistBot.updateMany({
      where: { id: bot.id, demoMessages: { lt: DEMO_MESSAGES_PER_BOT } },
      data: { demoMessages: { increment: 1 } },
    });
    if (took.count === 0) {
      return NextResponse.json({ error: t("tools.rcp.err.demoBot", { n: DEMO_MESSAGES_PER_BOT }), code: "demo_limit" }, { status: 429 });
    }
  }

  // The language to fall back on when a message's own is unclear: the
  // visitor's on the customer's site, the owner's chosen one in the demo.
  const fallback: ChatLang = surface === "embed" ? chatLang : bot.locale === "fr" ? "fr" : "en";
  const task = live ? "receptionist-live" : "receptionist-demo";
  const remaining = live ? null : Math.max(0, DEMO_MESSAGES_PER_BOT - bot.demoMessages - 1);
  // The message was not answered: it does not count.
  const giveBack = async () => {
    if (live) await giveBackMonthly(bot.id);
    else await prisma.receptionistBot.updateMany({ where: { id: bot.id, demoMessages: { gt: 0 } }, data: { demoMessages: { decrement: 1 } } }).catch(() => {});
  };
  const failure = (err: unknown) => {
    if (isAiBudgetError(err)) return { status: 503, body: { error: t("tools.rcp.err.budget"), code: "budget", contact } };
    console.error("[receptionist/chat]", bot.id, err instanceof Error ? err.message : err);
    return { status: 502, body: { error: t("tools.rcp.err.chatFailed"), code: "failed", contact } };
  };

  if (parsed.data.stream) {
    const parts = chatReplyStream(task, k, fallback, history, `receptionist:${bot.id}`, req.signal, settings.name);
    // Wait for the first words before answering, so a failure up front is
    // still an ordinary error response the window can retry.
    type Part = IteratorResult<{ delta: string } | { done: ChatReply }>;
    let first: Part;
    try {
      first = await parts.next();
      if (first.done || ("done" in first.value && !first.value.done.reply)) throw new Error("empty reply");
    } catch (err) {
      // A visitor who leaves before the first word has still used a reply:
      // the model was asked. Giving it back would let anyone ask without end
      // by hanging up early, outside the bot's allowance.
      if (!req.signal.aborted) await giveBack();
      const f = failure(err);
      return NextResponse.json(f.body, { status: f.status });
    }
    const enc = new TextEncoder();
    const line = (o: unknown) => enc.encode(`${JSON.stringify(o)}\n`);
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for (let r = first as Part; !r.done; r = await parts.next()) {
            if ("delta" in r.value) controller.enqueue(line({ d: r.value.delta }));
            else controller.enqueue(line({ done: true, reply: r.value.done.reply, offerLead: r.value.done.offerLead, remaining }));
          }
        } catch (err) {
          if (!req.signal.aborted) {
            await giveBack();
            try {
              controller.enqueue(line(failure(err).body));
            } catch {
              /* the visitor has gone */
            }
          }
        }
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      },
      cancel() {
        void parts.return(undefined);
      },
    });
    return new Response(body, {
      headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
    });
  }

  try {
    const out = await chatReply(task, k, fallback, history, `receptionist:${bot.id}`, settings.name);
    if (!out.reply) throw new Error("empty reply");
    return NextResponse.json({ reply: out.reply, offerLead: out.offerLead, remaining });
  } catch (err) {
    await giveBack();
    const f = failure(err);
    return NextResponse.json(f.body, { status: f.status });
  }
}
