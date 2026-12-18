import type { Metadata } from "next";
import { FileSignature, Table2, ListChecks, ClipboardCheck, PenLine, ListOrdered, FileCheck2 } from "lucide-react";
import HowItWorks from "@/components/tools/HowItWorks";
import { getLocale, getT } from "@/lib/i18n/server";
import { formatMoney, policyPrice } from "@/lib/policy/config";
import { pageMetadata } from "@/lib/seo/meta";
import JsonLd from "@/components/seo/JsonLd";
import { FaqBlock, KeyTakeaways } from "@/components/seo/AnswerBlocks";
import { breadcrumbNode, softwareAppNode } from "@/lib/seo/jsonld";
import PolicyForm from "./PolicyForm";

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return pageMetadata({
    path: "/tools/ai-policy",
    locale,
    title: t("tools.policy.meta.title"),
    socialTitle: t("tools.policy.name"),
    description: t("tools.policy.meta.description"),
    keywords: ["AI usage policy", "AI policy template", "ChatGPT policy for staff", "AI acceptable use policy", "politique d'usage de l'IA", "AI staff training quiz"],
  });
}

export const dynamic = "force-dynamic";

const WHAT = [
  { icon: FileSignature, n: 1 },
  { icon: Table2, n: 2 },
  { icon: ListChecks, n: 3 },
  { icon: ClipboardCheck, n: 4 },
];

export default async function AiPolicyPage() {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const price = policyPrice();
  const money = price ? formatMoney(price, locale === "fr" ? "fr-FR" : "en-US") : null;
  const name = t("tools.policy.name");

  return (
    <div className="pt-28 sm:pt-36 pb-20 min-h-screen bg-[#F4F7FB]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-[1fr_minmax(0,520px)] gap-10 lg:gap-14 items-start">
          <div className="max-w-2xl">
            <span className="section-tag">{name}</span>
            <h1 className="font-syne font-extrabold text-4xl md:text-5xl text-[#0D1B2A] mt-2 leading-tight break-words">
              {t("tools.policy.m.title")}
            </h1>
            <p className="font-dm text-[#3A4A5C] text-lg mt-4">
              {money ? t("tools.policy.m.lead.price", { price: money }) : t("tools.policy.m.lead.noPrice")}
            </p>
            <p className="font-dm text-sm text-[#7A8FA6] mt-3">{t("tools.policy.m.for")}</p>
            <a href="#policy-start" className="btn-primary mt-6 lg:hidden">{t("tools.policy.m.start")}</a>

            <h2 className="font-syne font-bold text-xl text-[#0D1B2A] mt-10">{t("tools.policy.m.whatTitle")}</h2>
            <div className="grid sm:grid-cols-2 gap-4 mt-4">
              {WHAT.map((w) => (
                <div key={w.n} className="bg-white border border-[#D2DCE8] rounded-2xl p-5">
                  <w.icon size={20} className="text-[#B8500A]" aria-hidden />
                  <h3 className="font-syne font-bold text-base text-[#0D1B2A] mt-3">{t(`tools.policy.m.what.${w.n}.title`)}</h3>
                  <p className="font-dm text-sm text-[#7A8FA6] mt-1 leading-relaxed">{t(`tools.policy.m.what.${w.n}.body`)}</p>
                </div>
              ))}
            </div>
          </div>

          <div id="policy-start" className="scroll-mt-28 lg:sticky lg:top-28">
            <h2 className="font-syne font-bold text-2xl text-[#0D1B2A]">{t("tools.policy.m.formTitle")}</h2>
            <p className="font-dm text-sm text-[#7A8FA6] mt-1 mb-4">{t("tools.policy.m.formSub")}</p>
            <PolicyForm />
          </div>
        </div>

        <HowItWorks
          className="mt-16"
          title={t("tools.policy.m.how.title")}
          steps={[
            { icon: PenLine, title: t("tools.policy.m.how.1.t"), body: t("tools.policy.m.how.1.b") },
            { icon: ListOrdered, title: t("tools.policy.m.how.2.t"), body: t("tools.policy.m.how.2.b") },
            { icon: FileCheck2, title: t("tools.policy.m.how.3.t"), body: t("tools.policy.m.how.3.b") },
          ]}
        />

        <KeyTakeaways
          className="mt-12 max-w-3xl"
          title={t("seo.takeaways")}
          items={[
            t("tools.policy.m.tldr.1"),
            t("tools.policy.m.tldr.2"),
            money ? t("tools.policy.m.tldr.price", { price: money }) : t("tools.policy.m.tldr.noPrice"),
          ]}
        />

        <FaqBlock
          className="mt-10 max-w-3xl"
          title={t("seo.faq")}
          path="/tools/ai-policy"
          items={(["legal", "who", "lang", "edit", "data"] as const).map((k) => ({ q: t(`tools.policy.faq.${k}.q`), a: t(`tools.policy.faq.${k}.a`) }))}
        />

        <JsonLd
          data={[
            softwareAppNode({
              name,
              description: t("tools.policy.meta.description"),
              path: "/tools/ai-policy",
              category: "BusinessApplication",
              priceCents: price,
            }),
            breadcrumbNode([
              { name: t("seo.home"), path: "/" },
              { name: t("seo.tools"), path: "/tools" },
              { name, path: "/tools/ai-policy" },
            ]),
          ]}
        />
      </div>
    </div>
  );
}
