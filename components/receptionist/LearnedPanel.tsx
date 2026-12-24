"use client";

import Link from "next/link";
import { ChevronDown, PencilLine } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// The first result, under the chat: the knowledge base the assistant built
// from the website and answers from, in the order customers ask.

export interface LearnedKnowledge {
  summary: string;
  services: Array<{ name: string; description: string; price: string }>;
  hours: string;
  locations: string[];
  highlights: string[];
  offers: string[];
  process: string;
  audience: string;
  policies: string[];
  topics: Array<{ title: string; content: string }>;
  faqs: Array<{ q: string; a: string }>;
}

export default function LearnedPanel({ k, domain, pages, editHref }: { k: LearnedKnowledge; domain: string; pages: number; editHref: string }) {
  const t = useT();
  const facts = ([
    ["hours", [k.hours]],
    ["locations", k.locations],
    ["offers", k.offers],
    ["process", [k.process]],
    ["policies", k.policies],
    ["highlights", k.highlights],
    ["audience", [k.audience]],
  ] as Array<[string, string[]]>).map(([id, v]) => [id, v.filter(Boolean)] as const).filter(([, v]) => v.length > 0);
  const more = [...k.faqs.map((f) => ({ a: f.q, b: f.a })), ...k.topics.map((x) => ({ a: x.title, b: x.content }))];
  const body = "font-dm text-sm leading-relaxed text-[#3A4A5C] [overflow-wrap:anywhere]";
  const head = "font-syne text-lg font-bold text-[#0D1B2A]";

  return (
    <section className="mt-10 min-w-0 rounded-[26px] bg-white p-6 shadow-[0_0_0_1px_rgba(13,27,42,0.07),0_30px_70px_-40px_rgba(13,27,42,0.32)] sm:p-10" aria-labelledby="rcp-kb" data-testid="rcp-knowledge-base">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0 max-w-2xl">
          <h2 id="rcp-kb" className="font-syne text-2xl font-bold text-[#0D1B2A] sm:text-3xl">{t("tools.rcp.kb.learnedTitle", { domain })}</h2>
          <p className="mt-2 font-dm text-base text-[#3A4A5C]">{t("tools.rcp.kb.learnedBody", { n: pages })}</p>
        </div>
        <Link href={editHref} className="btn-secondary" data-testid="rcp-kb-edit">
          <PencilLine size={15} aria-hidden /> {t("tools.rcp.kb.fix")}
        </Link>
      </div>
      {k.summary && <p className="mt-7 border-l-[3px] border-[#E8731C] pl-5 font-dm text-base leading-relaxed text-[#0D1B2A]">{k.summary}</p>}

      <div className="mt-9 grid min-w-0 gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="min-w-0">
          {k.services.length > 0 && (
            <>
              <h3 className={head}>{t("tools.rcp.kb.s.services")}</h3>
              <ul className="mt-3 divide-y divide-[#E8EDF4]">
                {k.services.slice(0, 8).map((s, i) => (
                  <li key={i} className="py-3">
                    <p className="flex flex-wrap items-baseline justify-between gap-x-4 font-dm text-sm font-semibold text-[#0D1B2A]"><span>{s.name}</span>{s.price && <span className="text-[#0E7C66]">{s.price}</span>}</p>
                    {s.description && <p className={`mt-0.5 ${body}`}>{s.description}</p>}
                  </li>
                ))}
              </ul>
              {k.services.length > 8 && <p className="mt-2 font-dm text-xs font-semibold text-[#5A6E84]">{t("tools.rcp.kb.more", { n: k.services.length - 8 })}</p>}
            </>
          )}
        </div>
        <dl className="min-w-0 space-y-6">
          {facts.map(([id, v]) => (
            <div key={id}>
              <dt className={head}>{t(`tools.rcp.kb.s.${id}`)}</dt>
              <dd className="mt-1.5 space-y-1.5">{v.slice(0, 6).map((x, i) => <p key={i} className={body}>{x}</p>)}</dd>
            </div>
          ))}
        </dl>
      </div>

      {more.length > 0 && (
        <div className="mt-10">
          <h3 className={head}>{t("tools.rcp.kb.canAnswer", { n: more.length })}</h3>
          <div className="mt-4 grid gap-2.5 lg:grid-cols-2 lg:items-start">
            {more.slice(0, 12).map((x, i) => (
              <details key={i} className="group rounded-2xl bg-[#F6F8FB] px-5 py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-dm text-sm font-semibold text-[#0D1B2A] [&::-webkit-details-marker]:hidden">
                  {x.a} <ChevronDown size={16} className="shrink-0 text-[#5A6E84] transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className={`mt-2 ${body}`}>{x.b}</p>
              </details>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
