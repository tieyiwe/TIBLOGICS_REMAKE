import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getLocale, getT } from "@/lib/i18n/server";
import ServicesClient from "./ServicesClient";
import JsonLd from "@/components/seo/JsonLd";
import { FaqBlock, KeyTakeaways } from "@/components/seo/AnswerBlocks";
import { breadcrumbNode, serviceNode } from "@/lib/seo/jsonld";

// The service cards are interactive (ServicesClient). The takeaways, FAQ and
// Service structured data are rendered on the server so crawlers and AI
// engines that do not run JavaScript read them too. All answers restate what
// the page and the rest of the site already say.
const SERVICES = ["agents", "automation", "strategy", "web", "security", "data", "mobile", "training", "iot"];

export default async function ServicesPage() {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const faq = [
    { q: t("seo.home.faq.1.q"), a: t("seo.home.faq.1.a") },
    { q: t("seo.home.faq.5.q"), a: t("seo.home.faq.5.a") },
    { q: t("seo.home.faq.2.q"), a: t("seo.home.faq.2.a") },
    { q: t("seo.home.faq.3.q"), a: t("seo.home.faq.3.a") },
    { q: t("seo.home.faq.4.q"), a: t("seo.home.faq.4.a") },
    { q: t("seo.services.faq.automation.q"), a: t("seo.services.faq.automation.a") },
    { q: t("seo.services.faq.training.q"), a: t("seo.services.faq.training.a") },
    { q: t("seo.services.faq.after.q"), a: t("seo.services.faq.after.a") },
  ];
  return (
    <>
      <ServicesClient />
      <div className="pb-20">
        <div className="mx-auto grid max-w-4xl gap-6 px-4 sm:px-6 lg:px-8">
          {/* AI visibility: its own page (/ai-visibility). */}
          <Link
            href={`/ai-visibility${locale === "en" ? "" : `?lang=${locale}`}`}
            data-track="cta-services-visibility"
            data-testid="services-visibility"
            className="group flex flex-col gap-2 rounded-2xl bg-[#0D1B2A] p-6 text-white sm:flex-row sm:items-center sm:justify-between"
          >
            <span>
              <span className="block font-dm text-xs font-bold uppercase tracking-[0.16em] text-[#F47C20]">{t("vis.kicker")}</span>
              <span className="mt-1 block font-syne text-xl font-extrabold">{t("vis.h1")}</span>
              <span className="mt-1 block font-dm text-sm text-white/75">{t("vis.who")}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 font-dm text-sm font-bold text-[#F9A96B] group-hover:underline">
              {t("vis.ctaScan")} <ArrowRight size={16} aria-hidden />
            </span>
          </Link>
          <KeyTakeaways
            title={t("seo.takeaways")}
            items={[1, 2, 3, 4].map((n) => t(`seo.services.tldr.${n}`))}
          />
          <FaqBlock title={t("seo.faq")} path="/services" items={faq} />
        </div>
      </div>
      <JsonLd
        data={[
          ...SERVICES.map((id) =>
            serviceNode({
              name: t(`pages.services.svc.${id}.name`),
              description: t(`pages.services.svc.${id}.desc`),
              path: id === "training" ? "/learning-box" : "/services",
            }),
          ),
          breadcrumbNode([
            { name: t("seo.home"), path: "/" },
            { name: t("pages.services.hero.tag"), path: "/services" },
          ]),
        ]}
      />
    </>
  );
}
