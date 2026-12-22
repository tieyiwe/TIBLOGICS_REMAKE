import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale } from "@/lib/i18n/server";
import { headers } from "next/headers";
import { I18nProvider } from "@/lib/i18n/client";
import { dictionary } from "@/lib/i18n/messages";
import type { Locale } from "@/lib/i18n/config";
import { findBotByPublicId } from "@/lib/receptionist/access";
import { isLiveBot } from "@/lib/receptionist/config";
import { chatLangOf, chatMessages } from "@/lib/receptionist/chat-langs";
import { effectiveKnowledge, parseKnowledge, parseSettings, publicContact, siteAllowed, suggestionsFor } from "@/lib/receptionist/knowledge";
import { rememberSeen } from "@/lib/receptionist/widget";
import EmbedShell, { EmbedReady } from "@/components/receptionist/EmbedShell";
import { SITE_URL } from "@/lib/seo/site";

// The chat inside the iframe on a customer's site (opened by
// /api/receptionist/embed.js). No site header or footer: the business's name,
// the chat, and a small "by TIBLOGICS" link. Outside /tools, so it sends its
// own texts (only the tools.rcp.* keys) to the client.
//
// Which sites may frame it is set per assistant (lib/receptionist/frame.ts).

export const metadata: Metadata = {
  title: "Chat",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const dynamic = "force-dynamic";

export default async function ReceptionistEmbedPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ publicId }, sp] = await Promise.all([params, searchParams]);
  const bot = await findBotByPublicId(publicId);
  if (!bot) notFound();
  // Opened inside the owner's own website (the embed): remember it, so the
  // manage page can say "Live on example.com" with nothing to check by hand.
  if (isLiveBot(bot)) {
    try {
      const ref = (await headers()).get("referer");
      const host = ref ? new URL(ref).hostname : "";
      if (host && siteAllowed(host, bot.domain, parseSettings(bot.settings))) await rememberSeen(bot.publicId, host);
    } catch {
      /* not a URL: ignore */
    }
  }
  // The chat window's language: ?lang from the embed script (the visitor's
  // browser), else the site's. English, French, Spanish, German, Chinese.
  const siteLocale = await getLocale();
  const lang = chatLangOf(sp.lang, siteLocale === "fr" ? "fr" : "en");
  const locale: Locale = lang === "fr" ? "fr" : "en";
  const dict = chatMessages(lang);
  const t = (k: string) => dict[k] ?? k;

  const knowledge = parseKnowledge(bot.knowledge);
  const name = bot.businessName ?? bot.domain;
  const contact = publicContact(knowledge && effectiveKnowledge(knowledge, parseSettings(bot.settings), name));
  const byline = (
    <a href={`${SITE_URL}/tools/ai-receptionist`} target="_blank" rel="noopener" className="shrink-0 hover:text-[#1B3A6B] hover:underline">
      {t("tools.rcp.chat.by")}
    </a>
  );

  if (!knowledge || !isLiveBot(bot)) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 bg-white p-6 text-center" lang={lang}>
        <EmbedReady />
        <p className="font-syne text-lg font-bold text-[#0D1B2A]">{name}</p>
        <p className="max-w-xs font-dm text-sm text-[#3A4A5C]">{t("tools.rcp.chat.unavailable")}</p>
        <div className="flex flex-col items-center gap-1 font-dm text-sm">
          {contact.phone && (
            <a className="font-semibold text-[#1B3A6B] underline" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>
              {contact.phone}
            </a>
          )}
          {contact.email && (
            <a className="font-semibold text-[#1B3A6B] underline" href={`mailto:${contact.email}`}>
              {contact.email}
            </a>
          )}
        </div>
        <p className="mt-4 font-dm text-[11px] text-[#7A8FA6]">{byline}</p>
      </div>
    );
  }

  const settings = parseSettings(bot.settings);
  const eff = effectiveKnowledge(knowledge, settings, name);
  // The owner's greeting is written in their language; a visitor browsing in
  // another one is greeted in theirs instead.
  const ownerLang = bot.locale === "fr" ? "fr" : "en";
  const greeting = lang === ownerLang ? eff.greeting : (dict["tools.rcp.chat.defaultGreeting"] ?? "").replace("{name}", name);
  return (
    <I18nProvider locale={locale} dict={dict}>
      <EmbedShell
        publicId={bot.publicId}
        lang={lang}
        businessName={name}
        greeting={greeting}
        contact={contact}
        site={bot.domain}
        color={settings.color}
        suggestions={suggestionsFor(eff, settings, t, lang === ownerLang)}
        footer={byline}
      />
    </I18nProvider>
  );
}
