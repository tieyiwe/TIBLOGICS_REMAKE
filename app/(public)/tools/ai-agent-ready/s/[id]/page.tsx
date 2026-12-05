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
  const description = `${copy.body} ${copy.cta} ${copy.ctaSub}.`;
  const image = { url: shareImageUrl(card.id), width: 1200, height: 630, alt: t("tools.agent.share.previewAlt", { host: card.host }) };
  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: `/tools/ai-agent-ready/s/${card.id}` },
    openGraph: { type: "website", title, description, url: `/tools/ai-agent-ready/s/${card.id}`, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function SharedScorePage({ params }: Props) {
  const { id } = await params;
  const [card, locale] = await Promise.all([load(id), getLocale()]);
  const t = translatorFor(locale);
  if (card) countShareView(card.id);
  const report = reportCents();
  const date = card ? new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(card.scannedAt) : "";

  return (
    <div className="min-h-screen bg-[#F4F7FB] pb-20 pt-28 sm:pt-40" data-testid="agent-share-page">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[1.35fr_1fr] lg:items-start lg:px-8">
        <section>
          {card ? (
            <>
              <h1 className="sr-only">{`${shareCopy(t, card).title} ${card.host} ${shareCopy(t, card).headline}`}</h1>
              {/* Phones get the square card (readable at that width). */}
              <picture>
                <source media="(max-width: 640px)" srcSet={shareImageUrl(card.id, "square")} width={1080} height={1080} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                src={shareImageUrl(card.id)}
                width={1200}
                height={630}
                alt={t("tools.agent.share.previewAlt", { host: card.host })}
                className="h-auto w-full rounded-2xl shadow-[0_24px_60px_-24px_rgba(13,27,42,0.55)] ring-1 ring-black/5"
                data-testid="agent-share-image"
                />
              </picture>
              <p className="mt-3 font-dm text-sm text-[#5A6E84]">{t("tools.agent.share.page.checked", { date })}</p>
            </>
          ) : (
            // A card that cannot be found (or a link copied wrongly): the invitation card.
            <>
              <div className="mb-4" data-testid="agent-share-welcome">
                <h1 className="font-syne text-2xl font-extrabold text-[#0D1B2A] sm:text-3xl">{t("tools.agent.share.page.goneTitle")}</h1>
                <p className="mt-1.5 font-dm text-[15px] text-[#3A4A5C]">{t("tools.agent.share.page.goneBody")}</p>
              </div>
              <picture>
                <source media="(max-width: 640px)" srcSet={`/api/tools/agent-ready/share/invite/image?format=square&lang=${locale}`} width={1080} height={1080} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/tools/agent-ready/share/invite/image?lang=${locale}`}
                  width={1200}
                  height={630}
                  alt={t("tools.agent.share.cta")}
                  className="h-auto w-full rounded-2xl shadow-[0_24px_60px_-24px_rgba(13,27,42,0.55)] ring-1 ring-black/5"
                  data-testid="agent-share-invite"
                />
              </picture>
            </>
          )}
          <div className="mt-6 rounded-2xl border border-[#D2DCE8] bg-white p-5 sm:p-6">
            <h2 className="font-syne text-xl font-extrabold text-[#0D1B2A] sm:text-2xl">{t("tools.agent.share.page.tryTitle")}</h2>
            <p className="mt-2 font-dm text-[15px] leading-relaxed text-[#3A4A5C]">{t("tools.agent.share.page.tryBody")}</p>
          </div>
        </section>
        <aside className="lg:sticky lg:top-28" id="test">
          <AgentHeroScanner reportPrice={report ? formatMoney(report, locale) : null} freeFirst={freeFirstScan()} track="cta-agent-share-try" />
        </aside>
      </div>
    </div>
  );
}
