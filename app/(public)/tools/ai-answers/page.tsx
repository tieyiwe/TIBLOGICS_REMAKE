import type { Metadata } from "next";
import { Check, ListOrdered, MessageSquareText, Search, Swords, Link2, Lightbulb } from "lucide-react";
import HowItWorks from "@/components/tools/HowItWorks";
import JsonLd from "@/components/seo/JsonLd";
import { FaqBlock, KeyTakeaways } from "@/components/seo/AnswerBlocks";
import { breadcrumbNode, softwareAppNode } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/meta";
import { getLocale, getT } from "@/lib/i18n/server";
import { formatMoney } from "@/lib/blueprint/config";
import { chatGptEnabled, FREE_PER_IP_PER_DAY, reportPriceCents } from "@/lib/answers/config";
import CheckForm from "./CheckForm";

// /tools/ai-answers: what ChatGPT and Claude answer when a customer asks for
// this kind of business nearby. The free check is the form; the full report
// is offered on the results page.

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return pageMetadata({
    path: "/tools/ai-answers",
    locale,
    title: t("tools.answers.meta.title"),
    description: t("tools.answers.meta.description"),
    keywords: ["AI visibility", "ChatGPT local business", "AI search", "AI recommendations", "local SEO AI", "generative engine optimization", "AI answer tracker"],
  });
}

const WHAT = [
  { icon: ListOrdered, n: 1 },
  { icon: Swords, n: 2 },
  { icon: Link2, n: 3 },
  { icon: Lightbulb, n: 4 },
];

export default async function AiAnswersPage() {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const price = formatMoney(reportPriceCents(), locale);
  const assistants = chatGptEnabled() ? t("tools.answers.assistants.both") : t("tools.answers.assistants.claude");

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F7FB] pb-20 pt-28 sm:pt-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-8 max-w-3xl text-center">
          <span className="section-tag">{t("tools.answers.hero.eyebrow")}</span>
          <h1 className="mt-2 break-words font-syne text-3xl font-extrabold leading-tight text-[#0D1B2A] sm:text-4xl md:text-5xl">{t("tools.answers.hero.title")}</h1>
          <p className="mx-auto mt-4 max-w-2xl font-dm text-base text-[#3A4A5C] sm:text-lg">{t("tools.answers.hero.body", { assistants })}</p>
        </div>

        <div id="check" className="scroll-mt-28">
          <CheckForm />
        </div>

        <section className="mt-16" aria-labelledby="answers-what">
          <h2 id="answers-what" className="text-center font-syne text-2xl font-bold text-[#0D1B2A] sm:text-3xl">{t("tools.answers.what.title")}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WHAT.map((w) => (
              <div key={w.n} className="rounded-2xl border border-[#D2DCE8] bg-white p-5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF0FA] text-[#2251A3]">
                  <w.icon size={20} aria-hidden />
                </span>
                <h3 className="mt-3 font-syne text-base font-bold text-[#0D1B2A]">{t(`tools.answers.what.${w.n}.title`)}</h3>
                <p className="mt-1 font-dm text-sm leading-relaxed text-[#3A4A5C]">{t(`tools.answers.what.${w.n}.body`)}</p>
              </div>
            ))}
          </div>
        </section>

        <HowItWorks
          className="mt-16"
          title={t("tools.how.title")}
          steps={[
            { icon: Search, title: t("tools.answers.how.1.t"), body: t("tools.answers.how.1.b") },
            { icon: MessageSquareText, title: t("tools.answers.how.2.t", { assistants }), body: t("tools.answers.how.2.b") },
            { icon: Lightbulb, title: t("tools.answers.how.3.t"), body: t("tools.answers.how.3.b") },
          ]}
        />

        <section className="mx-auto mt-16 max-w-3xl rounded-2xl border border-[#F47C20] bg-white p-6 shadow-lg shadow-[#F47C20]/10 sm:p-8" aria-labelledby="answers-full">
          <h2 id="answers-full" className="font-syne text-2xl font-bold text-[#0D1B2A]">{t("tools.answers.full.title")}</h2>
          <p className="mt-1 font-syne text-3xl font-extrabold text-[#0D1B2A]">{price}</p>
          <p className="mt-3 font-dm text-sm leading-relaxed text-[#3A4A5C]">{t("tools.answers.full.body")}</p>
          <ul className="mt-4 space-y-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n} className="flex gap-2 font-dm text-sm text-[#3A4A5C]">
                <Check size={16} className="mt-0.5 shrink-0 text-[#1E9E6A]" aria-hidden /> {t(`tools.answers.full.item${n}`)}
              </li>
            ))}
          </ul>
          <a href="#check" className="btn-primary mt-6 inline-flex justify-center rounded-xl px-6 py-3">
            {t("tools.answers.full.cta")}
          </a>
        </section>

        <KeyTakeaways
          className="mx-auto mt-12 max-w-3xl"
          title={t("seo.takeaways")}
          items={[t("tools.answers.tldr.1"), t("tools.answers.tldr.2", { n: FREE_PER_IP_PER_DAY }), t("tools.answers.tldr.3", { price })]}
        />

        <FaqBlock
          className="mx-auto mt-12 max-w-3xl"
          title={t("seo.faq")}
          path="/tools/ai-answers"
          items={[1, 2, 3, 4, 5].map((n) => ({ q: t(`tools.answers.faq.${n}.q`), a: t(`tools.answers.faq.${n}.a`, { price, n: FREE_PER_IP_PER_DAY }) }))}
        />

        <JsonLd
          data={[
            softwareAppNode({
              name: t("tools.answers.name"),
              description: t("tools.answers.meta.description"),
              path: "/tools/ai-answers",
              category: "WebApplication",
              priceCents: reportPriceCents(),
            }),
            breadcrumbNode([
              { name: t("seo.home"), path: "/" },
              { name: t("seo.tools"), path: "/tools" },
              { name: t("tools.answers.name"), path: "/tools/ai-answers" },
            ]),
          ]}
        />
      </div>
    </div>
  );
}
