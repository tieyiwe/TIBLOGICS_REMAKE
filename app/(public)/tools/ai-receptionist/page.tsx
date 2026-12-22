import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText, CalendarCheck, Code2, Languages, Link2, MessagesSquare, ShieldCheck, SlidersHorizontal, UserRoundPlus } from "lucide-react";
import HowItWorks from "@/components/tools/HowItWorks";
import JsonLd from "@/components/seo/JsonLd";
import { FaqBlock, KeyTakeaways } from "@/components/seo/AnswerBlocks";
import { breadcrumbNode, softwareAppNode } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/meta";
import { SITE_URL } from "@/lib/seo/site";
import { getLocale, getT } from "@/lib/i18n/server";
import { formatMoney } from "@/lib/blueprint/config";
import { monthlyMessageCap, priceCents, RECEPTIONIST_PATH } from "@/lib/receptionist/config";
import ReceptionistBuilder from "@/components/receptionist/ReceptionistBuilder";

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return pageMetadata({
    path: RECEPTIONIST_PATH,
    locale,
    title: t("tools.rcp.meta.title"),
    description: t("tools.rcp.meta.description"),
    keywords: ["AI receptionist", "website chatbot", "AI chat for small business", "lead capture chatbot", "réceptionniste IA", "chatbot site web"],
  });
}

export const dynamic = "force-dynamic";

const WHAT = [
  { icon: BookOpenText, k: "answers" },
  { icon: UserRoundPlus, k: "leads" },
  { icon: CalendarCheck, k: "booking" },
  { icon: Languages, k: "languages" },
  { icon: SlidersHorizontal, k: "control" },
  { icon: ShieldCheck, k: "honest" },
];

export default async function AiReceptionistPage() {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const price = formatMoney(priceCents(), locale);
  const cap = new Intl.NumberFormat(locale).format(monthlyMessageCap());

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F7FB] pb-20 pt-28 sm:pt-36">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div id="build" className="scroll-mt-28">
        <ReceptionistBuilder
          price={price}
          intro={
          <div className="min-w-0 max-w-2xl lg:pt-4">
            <span className="section-tag">{t("tools.rcp.name")}</span>
            <h1 className="mt-2 break-words font-syne text-4xl font-extrabold leading-tight text-[#0D1B2A] md:text-5xl">{t("tools.rcp.hero.title")}</h1>
            <p className="mt-4 font-dm text-lg text-[#3A4A5C]">{t("tools.rcp.hero.lead")}</p>
            <ul className="mt-5 space-y-2">
              {[1, 2, 3].map((n) => (
                <li key={n} className="flex gap-2.5 font-dm text-sm text-[#3A4A5C]">
                  <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#F47C20]" />
                  {t(`tools.rcp.hero.point${n}`, { price })}
                </li>
              ))}
            </ul>
            <p className="mt-8 font-dm text-sm text-[#3A4A5C]">
              {t("tools.rcp.open.have")}{" "}
              <Link href={`${RECEPTIONIST_PATH}/open`} className="font-semibold text-[#2251A3] underline underline-offset-4" data-testid="rcp-open-link">{t("tools.rcp.open.link")}</Link>
            </p>
          </div>
          }
        />
        </div>

        <HowItWorks
          className="mt-16"
          title={t("tools.how.title")}
          steps={[
            { icon: Link2, title: t("tools.rcp.how.1.t"), body: t("tools.rcp.how.1.b") },
            { icon: BookOpenText, title: t("tools.rcp.how.2.t"), body: t("tools.rcp.how.2.b") },
            { icon: MessagesSquare, title: t("tools.rcp.how.3.t"), body: t("tools.rcp.how.3.b", { price }) },
          ]}
        />

        <section className="mt-16" aria-labelledby="rcp-what">
          <h2 id="rcp-what" className="font-syne text-2xl font-bold text-[#0D1B2A] sm:text-3xl">{t("tools.rcp.what.title")}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WHAT.map((w) => (
              <div key={w.k} className="rounded-2xl border border-[#D2DCE8] bg-white p-5">
                <w.icon size={20} className="text-[#B8500A]" aria-hidden />
                <h3 className="mt-3 font-syne text-base font-bold text-[#0D1B2A]">{t(`tools.rcp.what.${w.k}.t`)}</h3>
                <p className="mt-1 font-dm text-sm leading-relaxed text-[#7A8FA6]">{t(`tools.rcp.what.${w.k}.b`)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16 grid min-w-0 gap-6 lg:grid-cols-2" aria-labelledby="rcp-price">
          <div className="rounded-2xl border border-[#D2DCE8] bg-white p-6 sm:p-7">
            <h2 id="rcp-price" className="font-syne text-2xl font-bold text-[#0D1B2A]">{t("tools.rcp.price.title")}</h2>
            <p className="mt-3 font-syne text-4xl font-extrabold text-[#0D1B2A]">
              {price}
              <span className="ml-1 font-dm text-base font-semibold text-[#7A8FA6]">{t("tools.rcp.price.perMonth")}</span>
            </p>
            <ul className="mt-5 space-y-2.5">
              {[
                t("tools.rcp.price.p1", { n: cap }),
                t("tools.rcp.price.p2"),
                t("tools.rcp.price.p3"),
                t("tools.rcp.price.p4"),
                t("tools.rcp.price.p5"),
              ].map((x) => (
                <li key={x} className="flex gap-2.5 font-dm text-sm text-[#3A4A5C]">
                  <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#F47C20]" />
                  {x}
                </li>
              ))}
            </ul>
            <a href="#build" className="btn-primary mt-6 w-full justify-center sm:w-auto">
              {t("tools.rcp.price.cta")}
            </a>
          </div>
          <div className="min-w-0 rounded-2xl border border-[#D2DCE8] bg-[#0D1B2A] p-6 text-white sm:p-7">
            <Code2 size={22} className="text-[#F47C20]" aria-hidden />
            <h2 className="mt-3 font-syne text-xl font-bold">{t("tools.rcp.embed.title")}</h2>
            <p className="mt-2 font-dm text-sm text-white/75">{t("tools.rcp.embed.body")}</p>
            <pre className="mt-4 overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-white/[0.06] p-4 font-mono text-xs leading-relaxed text-[#E8EEF6]">
              {`<script src="${SITE_URL}/api/receptionist/embed.js?bot=…" async></script>`}
            </pre>
            <p className="mt-3 font-dm text-xs text-white/60">{t("tools.rcp.embed.note")}</p>
          </div>
        </section>

        <div className="mt-12 grid min-w-0 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <KeyTakeaways
          className="min-w-0"
          title={t("seo.takeaways")}
          items={[t("tools.rcp.tldr.1"), t("tools.rcp.tldr.2"), t("tools.rcp.tldr.3", { price, n: cap })]}
        />

        <FaqBlock
          className="min-w-0"
          title={t("seo.faq")}
          path={RECEPTIONIST_PATH}
          items={[
            { q: t("tools.rcp.faq.source.q"), a: t("tools.rcp.faq.source.a") },
            { q: t("tools.rcp.faq.unknown.q"), a: t("tools.rcp.faq.unknown.a") },
            { q: t("tools.rcp.faq.price.q"), a: t("tools.rcp.faq.price.a", { price, n: cap }) },
            { q: t("tools.rcp.faq.install.q"), a: t("tools.rcp.faq.install.a") },
            { q: t("tools.rcp.faq.lang.q"), a: t("tools.rcp.faq.lang.a") },
            { q: t("tools.rcp.faq.change.q"), a: t("tools.rcp.faq.change.a") },
            { q: t("tools.rcp.faq.cancel.q"), a: t("tools.rcp.faq.cancel.a") },
          ]}
        />
        </div>

        <JsonLd
          data={[
            softwareAppNode({
              name: t("tools.rcp.name"),
              description: t("tools.rcp.meta.description"),
              path: RECEPTIONIST_PATH,
              category: "BusinessApplication",
              priceCents: priceCents(),
              recurring: "month",
            }),
            breadcrumbNode([
              { name: t("seo.home"), path: "/" },
              { name: t("seo.tools"), path: "/tools" },
              { name: t("tools.rcp.name"), path: RECEPTIONIST_PATH },
            ]),
          ]}
        />
      </div>
    </div>
  );
}
