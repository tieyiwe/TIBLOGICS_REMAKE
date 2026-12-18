import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, Inbox, Loader2 } from "lucide-react";
import prisma from "@/lib/prisma";
import { getLocale, getT } from "@/lib/i18n/server";
import { formatMoney } from "@/lib/blueprint/config";
import { findBotByToken } from "@/lib/receptionist/access";
import {
  DEMO_MESSAGES_PER_BOT, chatLink, embedCode, isLiveBot, monthKeyOf, monthlyMessageCap, priceCents, REBUILD_COOLDOWN_HOURS,
} from "@/lib/receptionist/config";
import { effectiveKnowledge, parseKnowledge, parseSettings, publicContact } from "@/lib/receptionist/knowledge";
import ReceptionistChat from "@/components/receptionist/ReceptionistChat";
import { BuildingRefresher, CopyBox, InstallForMe, PlanActions, RebuildButton, SettingsForm } from "./ManageControls";

// The owner's private page. The URL is the credential: kept out of search
// engines and out of the Referer header sent to any site linked from here.
export const metadata: Metadata = {
  title: "AI Receptionist",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

/** The site the chat was last opened from (set by app/receptionist/[publicId]). */
function installedOn(settings: unknown): string | null {
  const v = (settings as { seenOn?: unknown } | null)?.seenOn;
  return typeof v === "string" && /^[a-z0-9.-]{1,253}$/.test(v) ? v : null;
}

const card = "rounded-2xl border border-[#D2DCE8] bg-white p-5 sm:p-6";
const h2 = "font-syne text-lg font-bold text-[#0D1B2A]";

export default async function ReceptionistManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ live?: string; canceled?: string }>;
}) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const bot = await findBotByToken(token);
  if (!bot) notFound();
  const [t, locale] = await Promise.all([getT(), getLocale()]);

  const knowledge = parseKnowledge(bot.knowledge);
  const settings = parseSettings(bot.settings);
  const name = bot.businessName ?? bot.domain;
  const eff = knowledge ? effectiveKnowledge(knowledge, settings, name) : null;
  const live = isLiveBot(bot);
  const cap = monthlyMessageCap();
  const used = bot.monthKey === monthKeyOf() ? bot.monthMessages : 0;
  const date = (d: Date) => d.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" });
  const nextRebuild = new Date((bot.lastRebuiltAt ?? bot.createdAt).getTime() + REBUILD_COOLDOWN_HOURS * 3_600_000);
  const nextLabel = nextRebuild.getTime() > Date.now() ? nextRebuild.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : null;

  const leads = await prisma.receptionistLead.findMany({
    where: { botId: bot.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, createdAt: true, name: true, contact: true, message: true, transcript: true },
  });

  const statusBadge =
    bot.status === "building" ? (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF3FA] px-3 py-1 font-dm text-xs font-semibold text-[#1B3A6B]">
        <Loader2 size={12} className="animate-spin" aria-hidden /> {t("tools.rcp.status.building")}
      </span>
    ) : bot.status === "failed" ? (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 font-dm text-xs font-semibold text-red-700">
        <AlertTriangle size={12} aria-hidden /> {t("tools.rcp.status.failed")}
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 font-dm text-xs font-semibold text-green-700">
        <CheckCircle2 size={12} aria-hidden /> {live ? t("tools.rcp.plan.live") : t("tools.rcp.plan.demo")}
      </span>
    );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F7FB] pb-20 pt-28 sm:pt-36">
      {bot.status === "building" && <BuildingRefresher />}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {sp.live && !live && (
          <div className="mb-6 rounded-2xl border border-green-200 bg-green-50 p-4 font-dm text-sm text-green-800" role="status">
            {t("tools.rcp.manage.paidPending")}
          </div>
        )}
        {sp.canceled && (
          <div className="mb-6 rounded-2xl border border-[#D2DCE8] bg-white p-4 font-dm text-sm text-[#3A4A5C]">{t("tools.rcp.manage.checkoutCanceled")}</div>
        )}

        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <span className="section-tag">{t("tools.rcp.manage.tag")}</span>
            <h1 className="mt-2 break-words font-syne text-3xl font-extrabold text-[#0D1B2A] md:text-4xl">{name}</h1>
            <p className="mt-1 break-all font-dm text-sm text-[#7A8FA6]">{bot.domain}</p>
          </div>
          <div>{statusBadge}</div>
        </div>
        <p className="mt-3 max-w-2xl font-dm text-xs text-[#7A8FA6]">{t("tools.rcp.manage.private")}</p>

        {bot.status === "failed" && (
          <div className="mt-6 rounded-2xl border border-red-200 bg-white p-5 font-dm text-sm text-[#3A4A5C]" role="alert">
            {t(`tools.rcp.fail.${["invalid", "private", "unreachable", "empty", "budget", "ai"].includes(bot.error ?? "") ? bot.error : "unreachable"}`)}
          </div>
        )}

        <div className="mt-8 grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {/* Try it */}
          <section className="min-w-0" aria-labelledby="rcp-try">
            <h2 id="rcp-try" className={`${h2} mb-3`}>{t("tools.rcp.manage.try")}</h2>
            {eff ? (
              <ReceptionistChat publicId={bot.publicId} surface="demo" manageToken={token} businessName={name} greeting={eff.greeting} contact={publicContact(knowledge)} />
            ) : (
              <div className={`${card} flex items-center gap-2 font-dm text-sm text-[#3A4A5C]`}>
                <Clock size={16} aria-hidden /> {t("tools.rcp.manage.noKnowledge")}
              </div>
            )}
            {!live && eff && <p className="mt-2 font-dm text-xs text-[#7A8FA6]">{t("tools.rcp.manage.demoNote", { n: DEMO_MESSAGES_PER_BOT })}</p>}
          </section>

          {/* Plan */}
          <section className={`${card} min-w-0`} aria-labelledby="rcp-plan" id="plan">
            <h2 id="rcp-plan" className={h2}>{t("tools.rcp.manage.plan")}</h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 font-dm text-sm">
              <div className="rounded-xl bg-[#F7F9FC] p-3">
                <dt className="text-xs text-[#7A8FA6]">{t("tools.rcp.manage.planLabel")}</dt>
                <dd className="mt-0.5 font-semibold text-[#0D1B2A]">{live ? t("tools.rcp.plan.live") : t("tools.rcp.plan.demo")}</dd>
              </div>
              <div className="rounded-xl bg-[#F7F9FC] p-3">
                <dt className="text-xs text-[#7A8FA6]">{t("tools.rcp.manage.messages")}</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-[#0D1B2A]">
                  {new Intl.NumberFormat(locale).format(used)} / {new Intl.NumberFormat(locale).format(cap)}
                </dd>
              </div>
              {bot.subscriptionStatus && (
                <div className="col-span-2 rounded-xl bg-[#F7F9FC] p-3">
                  <dt className="text-xs text-[#7A8FA6]">{t("tools.rcp.manage.subscription")}</dt>
                  <dd className="mt-0.5 font-semibold text-[#0D1B2A]">
                    {t(`tools.rcp.sub.${["active", "trialing", "past_due", "canceled", "unpaid", "incomplete"].includes(bot.subscriptionStatus) ? bot.subscriptionStatus : "other"}`)}
                    {bot.currentPeriodEnd && <span className="font-normal text-[#7A8FA6]"> · {t("tools.rcp.manage.renews", { date: date(bot.currentPeriodEnd) })}</span>}
                  </dd>
                </div>
              )}
            </dl>
            {!live && <p className="mt-4 font-dm text-sm text-[#3A4A5C]">{t("tools.rcp.manage.goLiveBody", { price: formatMoney(priceCents(), locale), n: new Intl.NumberFormat(locale).format(cap) })}</p>}
            {bot.plan === "live" && !live && <p className="mt-3 font-dm text-sm text-amber-800">{t("tools.rcp.manage.paused")}</p>}
            <div className="mt-4">
              <PlanActions token={token} live={live} hasCustomer={!!bot.stripeCustomerId} ready={!!eff} />
            </div>
            {live && (
              <div className="mt-6 space-y-6" data-testid="rcp-install">
                {/* Seen on the owner's site: the chat page was opened from there. */}
                {installedOn(bot.settings) ? (
                  <p className="inline-flex items-center gap-2 rounded-full bg-[#E7F5F0] px-3 py-1.5 font-dm text-sm font-semibold text-[#0E7C66]" data-testid="rcp-installed">
                    <CheckCircle2 size={16} aria-hidden /> {t("tools.rcp.install.seen", { site: installedOn(bot.settings)! })}
                  </p>
                ) : (
                  <InstallForMe token={token} />
                )}
                {/* Option 1: nothing to install */}
                <div>
                  <h3 className="font-syne text-base font-bold text-[#0D1B2A]">{t("tools.rcp.install.linkTitle")}</h3>
                  <p className="mt-1 font-dm text-sm text-[#3A4A5C]">{t("tools.rcp.install.linkBody")}</p>
                  <div className="mt-3">
                    <CopyBox text={chatLink(bot.publicId)} testId="rcp-chat-link" label={t("tools.rcp.install.copyLink")} />
                  </div>
                </div>
                {/* Option 2: one line on the website */}
                <div>
                  <h3 className="font-syne text-base font-bold text-[#0D1B2A]">{t("tools.rcp.manage.embedTitle")}</h3>
                  <p className="mt-1 font-dm text-sm text-[#3A4A5C]">{t("tools.rcp.manage.embedBody")}</p>
                  <div className="mt-3">
                    <CopyBox text={embedCode(bot.publicId)} />
                  </div>
                  <details className="mt-3 rounded-xl border border-[#E3E9F2] bg-[#F7F9FC] p-4" data-testid="rcp-where">
                    <summary className="cursor-pointer font-dm text-sm font-semibold text-[#0D1B2A]">{t("tools.rcp.install.whereTitle")}</summary>
                    <ul className="mt-3 space-y-2 font-dm text-sm text-[#3A4A5C]">
                      {["wordpress", "wix", "squarespace", "shopify", "webflow", "other"].map((k) => (
                        <li key={k}><strong className="text-[#0D1B2A]">{t(`tools.rcp.install.p.${k}.name`)}:</strong> {t(`tools.rcp.install.p.${k}.how`)}</li>
                      ))}
                    </ul>
                  </details>
                </div>
                {/* Option 3: we do it */}
                <p className="font-dm text-sm text-[#3A4A5C]">
                  {t("tools.rcp.install.helpBody")}{" "}
                  <a href="/contact?topic=receptionist" className="font-semibold text-[#2251A3] underline">{t("tools.rcp.install.helpLink")}</a>
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Edits */}
        <div className="mt-6 grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section className={`${card} min-w-0`} aria-labelledby="rcp-edit">
            <h2 id="rcp-edit" className={h2}>{t("tools.rcp.manage.edit")}</h2>
            <p className="mt-1 mb-4 font-dm text-sm text-[#7A8FA6]">{t("tools.rcp.manage.editBody")}</p>
            <SettingsForm
              token={token}
              initial={settings}
              defaults={{ greeting: knowledge?.greeting ?? "", hours: knowledge?.hours ?? "", email: bot.ownerEmail ?? "" }}
            />
          </section>

          {/* What it knows */}
          <section className={`${card} min-w-0`} aria-labelledby="rcp-knows">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 id="rcp-knows" className={h2}>{t("tools.rcp.manage.knows")}</h2>
              <RebuildButton token={token} nextLabel={bot.status === "building" ? null : nextLabel} />
            </div>
            {eff ? (
              <div className="mt-4 space-y-4 font-dm text-sm text-[#3A4A5C]">
                {eff.summary && <p>{eff.summary}</p>}
                <Facts title={t("tools.rcp.k.hours")} items={eff.hours ? [eff.hours] : []} empty={t("tools.rcp.k.none")} />
                <Facts title={t("tools.rcp.k.locations")} items={eff.locations} empty={t("tools.rcp.k.none")} />
                <Facts
                  title={t("tools.rcp.k.contact")}
                  items={[eff.contact.phone, eff.contact.email, eff.contact.whatsapp && `WhatsApp ${eff.contact.whatsapp}`, eff.contact.bookingUrl].filter(Boolean)}
                  empty={t("tools.rcp.k.none")}
                />
                <Facts
                  title={t("tools.rcp.k.services")}
                  items={eff.services.map((s) => [s.name, s.price && `(${s.price})`, s.description && `: ${s.description}`].filter(Boolean).join(" "))}
                  empty={t("tools.rcp.k.none")}
                />
                <Facts title={t("tools.rcp.k.policies")} items={eff.policies} empty={t("tools.rcp.k.none")} />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#7A8FA6]">{t("tools.rcp.k.faqs")}</p>
                  {eff.faqs.length ? (
                    <div className="mt-1.5 divide-y divide-[#E8EFF8]">
                      {eff.faqs.map((f, i) => (
                        <details key={i} className="py-2">
                          <summary className="cursor-pointer font-semibold text-[#0D1B2A]">{f.q}</summary>
                          <p className="mt-1">{f.a}</p>
                        </details>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-[#7A8FA6]">{t("tools.rcp.k.none")}</p>
                  )}
                </div>
                {Array.isArray(bot.pages) && bot.pages.length > 0 && (
                  <p className="text-xs text-[#7A8FA6]">{t("tools.rcp.k.pages", { n: bot.pages.length })}</p>
                )}
              </div>
            ) : (
              <p className="mt-4 font-dm text-sm text-[#7A8FA6]">{t("tools.rcp.manage.noKnowledge")}</p>
            )}
          </section>
        </div>

        {/* Leads */}
        <section className={`${card} mt-6 min-w-0`} aria-labelledby="rcp-leads">
          <h2 id="rcp-leads" className={h2}>{t("tools.rcp.manage.leads", { n: leads.length })}</h2>
          {leads.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 font-dm text-sm text-[#7A8FA6]">
              <Inbox size={16} aria-hidden /> {t("tools.rcp.manage.noLeads")}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#E8EFF8]">
              {leads.map((l) => {
                const convo = Array.isArray(l.transcript) ? (l.transcript as Array<{ role?: string; content?: string }>) : [];
                return (
                  <li key={l.id} className="min-w-0 py-3 font-dm text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="min-w-0 break-words font-semibold text-[#0D1B2A]">
                        {l.name || t("tools.rcp.manage.noName")} · <span className="break-all font-normal">{l.contact}</span>
                      </p>
                      <p className="text-xs text-[#7A8FA6]">{date(l.createdAt)}</p>
                    </div>
                    {l.message && <p className="mt-1 whitespace-pre-wrap break-words text-[#3A4A5C]">{l.message}</p>}
                    {convo.length > 0 && (
                      <details className="mt-1.5">
                        <summary className="cursor-pointer text-xs font-semibold text-[#1B3A6B]">{t("tools.rcp.manage.transcript")}</summary>
                        <div className="mt-2 space-y-1.5 rounded-xl bg-[#F7F9FC] p-3 text-xs">
                          {convo.map((m, i) => (
                            <p key={i} className="whitespace-pre-wrap break-words">
                              <strong>{m.role === "user" ? t("tools.rcp.email.lead.visitor") : t("tools.rcp.email.lead.assistant")}:</strong> {String(m.content ?? "")}
                            </p>
                          ))}
                        </div>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Facts({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-[#7A8FA6]">{title}</p>
      {items.length ? (
        <ul className="mt-1 space-y-1">
          {items.map((x, i) => (
            <li key={i} className="break-words">{x}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[#7A8FA6]">{empty}</p>
      )}
    </div>
  );
}
