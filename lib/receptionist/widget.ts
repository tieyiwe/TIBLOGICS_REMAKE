import prisma from "@/lib/prisma";
import { ensureReceptionistTables } from "./db";
import { isLiveBot } from "./config";
import { chatLangOf, chatMessages, type ChatLang } from "./chat-langs";
import { effectiveKnowledge, parseKnowledge, parseSettings, siteAllowed, type Settings } from "./knowledge";
import { looksLikePublicId } from "./token";

// What the button on a customer's website needs to know (asked by
// app/api/receptionist/embed.js): may it show here, and how should it look.
// Every page view on every customer's site may ask, so one bot is read from
// the database at most once a minute per server, and visitors' browsers keep
// the answer for ten minutes.

interface Entry {
  at: number;
  bot: { id: string; domain: string; live: boolean; name: string; greeting: string; ownerLang: ChatLang; settings: Settings; seenOn: string | null } | null;
}
const cache = new Map<string, Entry>();
const TTL_MS = 60_000;

export const forgetWidget = (publicId: string) => void cache.delete(publicId);

async function load(publicId: string): Promise<Entry["bot"]> {
  const hit = cache.get(publicId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.bot;
  await ensureReceptionistTables();
  const b = await prisma.receptionistBot.findUnique({ where: { publicId } });
  let bot: Entry["bot"] = null;
  if (b) {
    const k = parseKnowledge(b.knowledge);
    const settings = parseSettings(b.settings);
    const name = b.businessName ?? b.domain;
    const seen = (b.settings as { seenOn?: unknown } | null)?.seenOn;
    bot = {
      id: b.id, domain: b.domain, live: !!k && isLiveBot(b), name, settings,
      greeting: k ? effectiveKnowledge(k, settings, name).greeting : "",
      ownerLang: b.locale === "fr" ? "fr" : "en",
      seenOn: typeof seen === "string" ? seen : null,
    };
  }
  if (cache.size > 5000) cache.clear();
  cache.set(publicId, { at: Date.now(), bot });
  return bot;
}

export type WidgetConfig =
  | { show: false; reason: "unknown" | "inactive" | "site" }
  | { show: true; name: string; greeting: string; color: string; position: "left" | "right"; teaser: boolean };

/** `host`: the website asking (from the browser's Origin header). */
export async function widgetConfig(publicId: string, host: string | null, langRaw: unknown): Promise<WidgetConfig> {
  if (!looksLikePublicId(publicId)) return { show: false, reason: "unknown" };
  const bot = await load(publicId);
  if (!bot) return { show: false, reason: "unknown" };
  if (!bot.live) return { show: false, reason: "inactive" };
  if (host && !siteAllowed(host, bot.domain, bot.settings)) return { show: false, reason: "site" };
  if (host) await rememberSeen(publicId, host);
  const lang = chatLangOf(langRaw);
  // The owner's greeting is in their language; others get the standard one.
  const greeting = lang === bot.ownerLang && bot.greeting
    ? bot.greeting
    : (chatMessages(lang)["tools.rcp.chat.defaultGreeting"] ?? "").replace("{name}", bot.name);
  return { show: true, name: bot.name, greeting: greeting.slice(0, 160), color: bot.settings.color, position: bot.settings.position, teaser: bot.settings.teaser };
}

/** The button is on the owner's site: the manage page then says so by itself. */
export async function rememberSeen(publicId: string, host: string): Promise<void> {
  const h = host.toLowerCase().replace(/^www\./, "");
  const cached = cache.get(publicId)?.bot;
  if (cached?.seenOn === h) return;
  // Only this one key is written, so an edit saved at the same moment is kept.
  await prisma.$executeRaw`
    UPDATE "ReceptionistBot" SET "settings" = COALESCE("settings", '{}'::jsonb) || jsonb_build_object('seenOn', ${h}::text)
    WHERE "publicId" = ${publicId} AND ("settings"->>'seenOn') IS DISTINCT FROM ${h}`.catch((err) =>
    console.error("[receptionist/widget] seen", err instanceof Error ? err.message : err),
  );
  if (cached) cached.seenOn = h;
}
