import type { Metadata } from "next";
import { cache } from "react";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { formatMoney } from "@/lib/blueprint/config";
import { freeFirstScan, reportCents } from "@/lib/agent-ready/prices";
import { countShareView, shareById, shareCopy, shareImageUrl } from "@/lib/agent-ready/share";
import AgentHeroScanner from "@/components/public/AgentHeroScanner";

// A shared AI agent readiness score (80 and above): the card, then the check
// itself, so whoever sees the post can test their own site in 30 seconds.
// Shows only the site and its score; the report stays private. Not indexed.

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };
const load = cache((id: string) => shareById(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = await load((await params).id);
  if (!card) {
    const locale = await getLocale();
    const t = translatorFor(locale);
    const title = t("tools.agent.share.cta");
    const description = `${t("tools.agent.share.page.tryBody")} ${t("tools.agent.share.ctaSub")}.`;
    const url = `/api/tools/agent-ready/share/invite/image?lang=${locale}`;
    return { title, description, robots: { index: false, follow: true }, openGraph: { type: "website", title, description, images: [{ url, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [url] } };
  }
  // The preview speaks the sharer's language, like the image.
  const t = translatorFor(card.locale);
  const copy = shareCopy(t, card);
  const title = `${copy.title} ${card.host} ${copy.headline}`;
  // The invitation first: it is what the people who see the post act on.
  const description = `${copy.cta} ${copy.ctaSub} 👉 ${copy.body}`;
  const image = { url: shareImageUrl(card.id), width: 1200, height: 630, alt: t("tools.agent.share.previewAlt", { host: card.host }) };
  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: `/tools/ai-agent-ready/s/${card.id}` },
    openGraph: { type: "website", title, description, url: `/tools/ai-agent-ready/s/${card.id}`, images: [image] },
    // X lays this title over the picture: make it the invitation to click.
    twitter: { card: "summary_large_image", site: "@tiblogics", title: `${copy.cta} ${copy.ctaSub} →`, description, images: [image.url] },
  };
}

export default async function SharedScorePage({ params }: Props) {
  const { id } = await params;
  const [card, locale] = await Promise.all([load(id), getLocale()]);
  const t = translatorFor(locale);
  if (card) countShareView(card.id);
  const report = reportCents();

  // Whoever opens a shared card gets the "?" card: their own score is one
  // test away. (The link preview on social media still shows the sharer's card.)
  return (
    // Phones: heading, then the website field, then the card, so the field is
    // in the first screen. Desktop: card on the left, the field beside it.
    <div className="min-h-screen bg-[#F4F7FB] pb-16 pt-[6.5rem] sm:pb-20 sm:pt-40" data-testid="agent-share-page">
      <div className="mx-auto grid max-w-6xl gap-5 px-4 sm:gap-8 sm:px-6 lg:grid-cols-[1.35fr_1fr] lg:items-start lg:px-8">
        <div className="lg:col-start-1 lg:row-start-1" data-testid="agent-share-welcome">
          <p className="font-dm text-sm font-semibold text-[#F47C20]">{t("tools.agent.share.page.goneTitle")}</p>
          <h1 className="mt-1 font-syne text-2xl font-extrabold text-[#0D1B2A] sm:text-3xl">{t("tools.agent.share.invite.title")}</h1>
          <p className="mt-1.5 font-dm text-[15px] text-[#3A4A5C]">{t("tools.agent.share.invite.lead")}</p>
        </div>
        <aside className="lg:sticky lg:top-28 lg:col-start-2 lg:row-span-2 lg:row-start-1" id="test">
          <AgentHeroScanner compact reportPrice={report ? formatMoney(report, locale) : null} freeFirst={freeFirstScan()} track="cta-agent-share-try" />
        </aside>
        <section className="lg:col-start-1 lg:row-start-2">
          <picture>
            <source media="(max-width: 640px)" srcSet={`/api/tools/agent-ready/share/invite/image?format=square&lang=${locale}`} width={1080} height={1080} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/tools/agent-ready/share/invite/image?lang=${locale}`}
              width={1200}
              height={630}
              alt={t("tools.agent.share.invite.title")}
              className="h-auto w-full rounded-2xl shadow-[0_24px_60px_-24px_rgba(13,27,42,0.55)] ring-1 ring-black/5"
              data-testid="agent-share-invite"
            />
          </picture>
          <p className="mt-4 font-dm text-[15px] leading-relaxed text-[#3A4A5C]">{t("tools.agent.share.page.tryBody")}</p>
        </section>
      </div>
    </div>
  );
}
