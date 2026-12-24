import { NextRequest, NextResponse } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { checkMemoryRateLimit } from "@/lib/rate-limit";
import { findBotByPublicId } from "@/lib/receptionist/access";
import { effectiveKnowledge, parseKnowledge, parseSettings, publicContact, suggestionsFor } from "@/lib/receptionist/knowledge";
import { greetingFor } from "@/lib/receptionist/greeting";
import { getT } from "@/lib/i18n/server";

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
  const settings = parseSettings(bot.settings);
  const eff = k ? effectiveKnowledge(k, settings, bot.businessName ?? bot.domain) : null;
  const pages = Array.isArray(bot.pages) ? (bot.pages as Array<{ url?: unknown }>) : [];
  const t = await getT();
  return NextResponse.json(
    {
      status: bot.status,
      error: bot.status === "failed" ? bot.error : null,
      businessName: bot.businessName ?? bot.domain,
      domain: bot.domain,
      assistantName: settings.name,
      greeting: k ? greetingFor({ site: k, settings, business: bot.businessName ?? bot.domain, lang: bot.locale === "fr" ? "fr" : "en", ownerLang: bot.locale === "fr" ? "fr" : "en" }) : "",
      contact: publicContact(eff),
      color: settings.color,
      suggestions: eff ? suggestionsFor(eff, settings, t) : [],
      // What was read and learned: the public pages' paths, and counts.
      pages: pages.slice(0, 13).map((p) => {
        try {
          return new URL(String(p.url)).pathname;
        } catch {
          return "/";
        }
      }),
      learned: eff
        ? {
            services: eff.services.length,
            answers: eff.faqs.length,
            hours: !!eff.hours,
            location: eff.locations.length > 0,
            contact: !!(eff.contact.phone || eff.contact.email || eff.contact.whatsapp),
            booking: !!eff.contact.bookingUrl,
          }
        : null,
      // The builder's page shows what was learned from the site. Not for a
      // live assistant, whose public id is on its customer's website.
      knowledge: k && bot.plan === "demo"
        ? { summary: k.summary, services: k.services.slice(0, 40), hours: k.hours, locations: k.locations, highlights: k.highlights, offers: k.offers, process: k.process, audience: k.audience, policies: k.policies, topics: k.topics, faqs: k.faqs }
        : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
