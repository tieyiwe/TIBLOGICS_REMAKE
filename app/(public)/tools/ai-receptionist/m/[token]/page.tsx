import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertTriangle, CalendarCheck, Check, Clock, ExternalLink, Headset, Inbox, Languages, Loader2, Lock, Mail, Phone, ShieldCheck, UserRoundCheck } from "lucide-react";
import prisma from "@/lib/prisma";
import { getLocale, getT } from "@/lib/i18n/server";
import { formatMoney } from "@/lib/blueprint/config";
import { findBotByToken } from "@/lib/receptionist/access";
import {
  DEMO_MESSAGES_PER_BOT, chatLink, embedCode, inPaymentGrace, isLiveBot, monthKeyOf, monthlyMessageCap, priceCents, REBUILD_COOLDOWN_HOURS,
} from "@/lib/receptionist/config";
import { effectiveKnowledge, parseKnowledge, parseSettings, publicContact, suggestionsFor } from "@/lib/receptionist/knowledge";
import { greetingFor } from "@/lib/receptionist/greeting";
import { accentOf } from "@/components/receptionist/accent";
import { BuildingRefresher, InstallCenter, PayButton, PaymentLanding, RebuildButton, Workspace, type TabId } from "./ManageControls";

/** What the owner gets from it, in the order they care about. */
const VALUES = [
  { k: "service", icon: Headset },
  { k: "leads", icon: UserRoundCheck },
  { k: "booking", icon: CalendarCheck },
  { k: "languages", icon: Languages },
];

// The owner's private page. The URL is the credential: kept out of search
// engines and out of the Referer header sent to any site linked from here.
//
// One thing to do at the top, always: go live, then add it to the website,
// then (once it is there) how it is doing. Under it, the workspace: what can
// be changed, beside the chat as visitors see it.
export const metadata: Metadata = {
  title: "AI Receptionist",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

/** The site the chat button was last seen on (lib/receptionist/widget.ts). */
function installedOn(settings: unknown): string | null {
  const v = (settings as { seenOn?: unknown } | null)?.seenOn;
  return typeof v === "string" && /^[a-z0-9.-]{1,253}$/.test(v) ? v : null;
}

const sheet = "rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(13,27,42,0.07),0_24px_60px_-36px_rgba(13,27,42,0.32)]";
const FAILS = ["invalid", "private", "unreachable", "empty", "budget", "ai"];
const SUBS = ["active", "trialing", "past_due", "canceled", "unpaid", "incomplete"];

export default async function ReceptionistManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ live?: string; canceled?: string; session?: string }>;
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
  const grace = inPaymentGrace(bot);
  const cardFailed = bot.plan === "live" && ["past_due", "unpaid"].includes(bot.subscriptionStatus ?? "");
  const seen = live ? installedOn(bot.settings) : null;
  const cap = monthlyMessageCap();
  const used = bot.monthKey === monthKeyOf() ? bot.monthMessages : 0;
  const num = (n: number) => new Intl.NumberFormat(locale).format(n);
  const date = (d: Date) => d.toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" });
  const price = formatMoney(priceCents(), locale);
  const nextRebuild = new Date((bot.lastRebuiltAt ?? bot.createdAt).getTime() + REBUILD_COOLDOWN_HOURS * 3_600_000);
  const nextLabel = nextRebuild.getTime() > Date.now() ? nextRebuild.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : null;
  const accent = accentOf(settings.color);
  // What it says first without a greeting of the owner's, in the assistant's language.
  const botLang = bot.locale === "fr" ? "fr" : "en";
  const standard = (assistant: string) => greetingFor({ site: knowledge, settings: { ...settings, greeting: "", name: assistant }, business: name, lang: botLang, ownerLang: botLang });

  const [leads, leadCount] = await Promise.all([
    prisma.receptionistLead.findMany({
      where: { botId: bot.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, createdAt: true, name: true, contact: true, message: true, transcript: true },
    }),
    prisma.receptionistLead.count({ where: { botId: bot.id } }),
  ]);

  const state = bot.status === "building" ? "building" : !eff ? "failed" : cardFailed ? "card" : live ? (seen ? "on" : "install") : "test";
  const badge = {
    building: { dot: "bg-[#2251A3]", box: "bg-[#EBF0FA] text-[#1B3A6B]", text: t("tools.rcp.status.building") },
    failed: { dot: "bg-red-600", box: "bg-red-50 text-red-800", text: t("tools.rcp.status.failed") },
    card: { dot: "bg-[#D97706]", box: "bg-[#FFF4E2] text-[#8A4B08]", text: t("tools.rcp.sub.past_due") },
    on: { dot: "bg-[#22A06B]", box: "bg-[#E4F4EE] text-[#0B5D4D]", text: t("tools.rcp.install.seen", { site: seen ?? "" }) },
    install: { dot: "bg-[#22A06B]", box: "bg-[#E4F4EE] text-[#0B5D4D]", text: t("tools.rcp.status.live") },
    test: { dot: "bg-[#7A8FA6]", box: "bg-[#EEF2F7] text-[#3A4A5C]", text: t("tools.rcp.status.test") },
  }[state];

  const steps = [t("tools.rcp.steps.1"), t("tools.rcp.steps.2"), t("tools.rcp.steps.3")];
  const at = live ? (seen ? 3 : 2) : 1;
  const install = <InstallCenter token={token} code={embedCode(bot.publicId)} link={chatLink(bot.publicId)} domain={bot.domain} installed={seen} />;

  const tabs: Array<{ id: TabId; label: string; count?: number }> = [
    { id: "knows", label: t("tools.rcp.manage.knows") },
    { id: "customise", label: t("tools.rcp.tab.customise") },
    { id: "contacts", label: t("tools.rcp.tab.contacts"), count: leadCount },
    ...(seen ? [{ id: "install" as const, label: t("tools.rcp.tab.install") }] : []),
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F4F7FB] pb-24 pt-28 sm:pt-36">
      {bot.status === "building" && <BuildingRefresher />}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {sp.live && !live && <PaymentLanding token={token} session={typeof sp.session === "string" ? sp.session : null} />}
        {sp.canceled && !live && (
          <div className="mb-6 rounded-2xl border border-[#DCE4EE] bg-white p-4 font-dm text-sm text-[#3A4A5C] sm:p-5" role="status">{t("tools.rcp.manage.checkoutCanceled")}</div>
        )}

        {/* Who this is, and how it stands */}
        <header className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-syne text-2xl font-bold sm:h-[68px] sm:w-[68px] sm:text-3xl" style={{ background: accent.bg, color: accent.ink }}>
              {(name.trim()[0] ?? "?").toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="font-dm text-xs font-semibold uppercase tracking-[0.16em] text-[#B4560F]">{settings.name ? t("tools.rcp.manage.tagNamed", { assistant: settings.name }) : t("tools.rcp.manage.tag")}</p>
              <h1 className="mt-1 break-words font-syne text-2xl font-bold leading-tight text-[#0D1B2A] sm:text-4xl">{name}</h1>
              <a href={`https://${bot.domain}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1.5 font-dm text-sm text-[#5A6E84] hover:text-[#0D1B2A]">
                <span className="truncate">{bot.domain}</span> <ExternalLink size={13} className="shrink-0" aria-hidden />
              </a>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-dm text-sm font-semibold ${badge.box}`} data-testid="rcp-status">
              {state === "building" ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <span className={`h-2 w-2 rounded-full ${badge.dot}`} aria-hidden />} {badge.text}
            </span>
            {bot.stripeCustomerId && <PayButton token={token} kind="billing" tone="plain">{t("tools.rcp.manage.billing")}</PayButton>}
          </div>
        </header>

        {/* The one next thing to do */}
        {state === "building" && (
          <section className={`${sheet} mt-8 flex items-center gap-4 p-6 sm:p-8`}>
            <Clock size={22} className="shrink-0 text-[#2251A3]" aria-hidden />
            <p className="font-dm text-base text-[#3A4A5C]">{eff ? t("tools.rcp.manage.rebuilding") : t("tools.rcp.manage.noKnowledge")}</p>
          </section>
        )}
        {bot.status !== "building" && bot.error && (
          <section className="mt-8 flex items-start gap-3 rounded-2xl border border-[#F2D3A6] bg-[#FFF9EF] p-5 font-dm text-sm text-[#6B3F08]" role="alert">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden />
            <p>{eff && <strong>{t("tools.rcp.manage.rebuildFailed")} </strong>}{t(`tools.rcp.fail.${FAILS.includes(bot.error) ? bot.error : "unreachable"}`)}</p>
          </section>
        )}
        {cardFailed && (
          <section className="mt-8 flex flex-col gap-4 rounded-[22px] border border-[#F2D3A6] bg-[#FFF9EF] p-6 sm:flex-row sm:items-center sm:justify-between" role="alert" data-testid="rcp-card-failed">
            <div className="min-w-0">
              <h2 className="font-syne text-xl font-bold text-[#0D1B2A]">{t("tools.rcp.manage.cardTitle")}</h2>
              <p className="mt-1 max-w-2xl font-dm text-sm text-[#6B3F08]">{grace ? t("tools.rcp.manage.cardGrace") : t("tools.rcp.manage.paused")}</p>
            </div>
            <PayButton token={token} kind="billing">{t("tools.rcp.manage.cardFix")}</PayButton>
          </section>
        )}

        {state === "test" && (
          <section className="mt-8 overflow-hidden rounded-[26px] bg-[#0B1726] text-white shadow-[0_40px_90px_-45px_rgba(11,23,38,0.8)]" aria-labelledby="rcp-plan" id="plan">
            <Steps steps={steps} at={at} dark />
            <div className="grid min-w-0 gap-8 p-6 pt-7 sm:p-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
              <div className="min-w-0">
                <h2 id="rcp-plan" className="font-syne text-3xl font-bold leading-tight sm:text-4xl">{t("tools.rcp.golive.title", { domain: bot.domain })}</h2>
                <p className="mt-3 max-w-xl font-dm text-base leading-relaxed text-white/75">{t("tools.rcp.golive.body")}</p>
                <ul className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2" data-testid="rcp-values">
                  {VALUES.map((v) => (
                    <li key={v.k} className="flex min-w-0 gap-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-[#F0A366]"><v.icon size={20} aria-hidden /></span>
                      <span className="min-w-0">
                        <span className="block font-dm text-base font-semibold leading-snug text-white">{t(`tools.rcp.value.${v.k}.t`)}</span>
                        <span className="mt-1 block font-dm text-sm leading-relaxed text-white/70">{t(`tools.rcp.value.${v.k}.b`)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="min-w-0 self-center rounded-[20px] bg-white/[0.07] p-6 ring-1 ring-white/10 sm:p-7">
                <p className="flex items-baseline gap-2">
                  <span className="font-syne text-5xl font-bold">{price}</span>
                  <span className="font-dm text-base text-white/70">{t("tools.rcp.price.perMonth")}</span>
                </p>
                <p className="mt-1.5 font-dm text-sm text-white/70">{t("tools.rcp.golive.cancel")}</p>
                <ul className="my-6 space-y-2.5">
                  {[1, 2, 3, 4].map((n) => (
                    <li key={n} className="flex gap-2.5 font-dm text-sm leading-snug text-white/90">
                      <Check size={17} className="mt-0.5 shrink-0 text-[#F0A366]" aria-hidden /> {t(`tools.rcp.golive.p${n}`, { n: num(cap) })}
                    </li>
                  ))}
                </ul>
                <PayButton token={token} kind="checkout" tone="light">{t("tools.rcp.manage.goLive")}</PayButton>
                <p className="mt-3 flex items-center justify-center gap-1.5 font-dm text-xs text-white/60">
                  <ShieldCheck size={13} aria-hidden /> {t("tools.rcp.golive.secure")}
                </p>
              </div>
            </div>
          </section>
        )}

        {state === "install" && (
          <section className={`${sheet} mt-8 overflow-hidden`} aria-labelledby="rcp-install-h">
            <Steps steps={steps} at={at} />
            <div className="p-5 pt-6 sm:p-10 sm:pt-8">
              <h2 id="rcp-install-h" className="font-syne text-2xl font-bold leading-tight text-[#0D1B2A] sm:text-3xl">{t("tools.rcp.install.title", { domain: bot.domain })}</h2>
              <p className="mb-6 mt-2 font-dm text-base text-[#3A4A5C]">{t("tools.rcp.install.lead")}</p>
              {install}
            </div>
          </section>
        )}

        {live && (
          <dl className="mt-6 grid gap-4 sm:grid-cols-3" data-testid="rcp-stats">
            <Stat label={t("tools.rcp.manage.messages")} value={num(used)} note={t("tools.rcp.manage.ofMonth", { n: num(cap) })} meter={used / cap} />
            <Stat label={t("tools.rcp.tab.contacts")} value={num(leadCount)} note={leads[0] ? t("tools.rcp.manage.lastLead", { date: date(leads[0].createdAt) }) : t("tools.rcp.manage.noLeads")} />
            <Stat
              label={t("tools.rcp.manage.subscription")}
              value={t(`tools.rcp.sub.${SUBS.includes(bot.subscriptionStatus ?? "") ? bot.subscriptionStatus : "other"}`)}
              note={bot.currentPeriodEnd ? t("tools.rcp.manage.renews", { date: date(bot.currentPeriodEnd) }) : `${price} ${t("tools.rcp.price.perMonth")}`}
            />
          </dl>
        )}

        {eff && (
          <Workspace
            token={token}
            publicId={bot.publicId}
            initial={settings}
            defaults={{ greeting: standard(""), named: standard("{assistant}"), email: bot.ownerEmail ?? "", domain: bot.domain }}
            businessName={name}
            contact={publicContact(eff)}
            suggestions={suggestionsFor(eff, settings, t)}
            demoNote={live ? null : t("tools.rcp.manage.demoNote", { n: DEMO_MESSAGES_PER_BOT })}
            tabs={tabs}
            install={install}
            site={knowledge!}
            pagesNote={Array.isArray(bot.pages) && bot.pages.length > 0 ? t("tools.rcp.k.pages", { n: bot.pages.length }) : ""}
            rebuild={<RebuildButton token={token} nextLabel={bot.status === "building" ? null : nextLabel} />}
            contacts={
              leads.length === 0 ? (
                <div className="flex flex-col items-center px-4 py-12 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F2F5F9] text-[#5A6E84]"><Inbox size={24} aria-hidden /></span>
                  <p className="mt-4 font-syne text-lg font-bold text-[#0D1B2A]">{t("tools.rcp.manage.noLeads")}</p>
                  <p className="mt-1 max-w-sm font-dm text-sm text-[#5A6E84]">{t("tools.rcp.manage.noLeadsBody")}</p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {leads.map((l) => {
                    const convo = Array.isArray(l.transcript) ? (l.transcript as Array<{ role?: string; content?: string }>) : [];
                    const email = l.contact.includes("@");
                    return (
                      <li key={l.id} className="min-w-0 rounded-2xl border border-[#E3E9F2] p-4 font-dm text-sm sm:p-5" data-testid="rcp-lead">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="break-words font-semibold text-[#0D1B2A]">{l.name || t("tools.rcp.manage.noName")}</p>
                            <p className="mt-0.5 break-all text-[#5A6E84]">{l.contact} · {date(l.createdAt)}</p>
                          </div>
                          <a href={email ? `mailto:${encodeURIComponent(l.contact).replace("%40", "@")}` : `tel:${l.contact.replace(/[^\d+]/g, "")}`} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#0B1726] px-4 py-2 text-xs font-semibold text-white hover:bg-[#13294B]">
                            {email ? <Mail size={13} aria-hidden /> : <Phone size={13} aria-hidden />} {email ? t("tools.rcp.manage.reply") : t("tools.rcp.manage.call")}
                          </a>
                        </div>
                        {l.message && <p className="mt-3 whitespace-pre-wrap break-words text-[#3A4A5C]">{l.message}</p>}
                        {convo.length > 0 && (
                          <details className="mt-3">
                            <summary className="cursor-pointer text-xs font-semibold text-[#1B3A6B]">{t("tools.rcp.manage.transcript")}</summary>
                            <div className="mt-2 space-y-2 rounded-xl bg-[#F6F8FB] p-4 text-xs leading-relaxed">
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
              )
            }
          />
        )}

        <p className="mt-10 flex items-start justify-center gap-2 text-center font-dm text-xs text-[#5A6E84]">
          <Lock size={13} className="mt-0.5 shrink-0" aria-hidden /> {t("tools.rcp.manage.private")}
        </p>
      </div>
    </div>
  );
}

function Steps({ steps, at, dark = false }: { steps: string[]; at: number; dark?: boolean }) {
  // Inline: the site theme repaints border classes for light surfaces.
  const line = dark ? { borderColor: "rgba(255,255,255,0.12)" } : undefined;
  return (
    <ol className={`flex min-w-0 border-b ${dark ? "" : "border-[#E8EDF4]"}`} style={line}>
      {steps.map((s, i) => {
        const done = i < at;
        const now = i === at;
        return (
          <li key={s} aria-current={now ? "step" : undefined} style={line} className={`flex min-w-0 flex-1 flex-col items-center gap-2 px-2 py-4 text-center font-dm text-xs font-semibold sm:flex-row sm:px-6 sm:py-5 sm:text-left sm:text-sm ${i ? (dark ? "border-l" : "border-l border-[#E8EDF4]") : ""} ${dark ? (now ? "text-white" : "text-white/60") : now ? "text-[#0D1B2A]" : "text-[#5A6E84]"}`}>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-[#0E7C66] text-white" : now ? "bg-[#E8731C] text-white" : dark ? "bg-white/10 text-white/70" : "bg-[#EEF2F7] text-[#5A6E84]"}`}>
              {done ? <Check size={14} aria-hidden /> : i + 1}
            </span>
            {s}
          </li>
        );
      })}
    </ol>
  );
}

function Stat({ label, value, note, meter }: { label: string; value: string; note: string; meter?: number }) {
  return (
    <div className={`${sheet} p-5 sm:p-6`}>
      <dt className="font-dm text-sm text-[#5A6E84]">{label}</dt>
      <dd className="mt-1.5 font-syne text-3xl font-bold tabular-nums text-[#0D1B2A]">{value}</dd>
      {meter !== undefined && (
        <dd className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#E8EDF4]" aria-hidden>
          <div className={`h-full rounded-full ${meter > 0.85 ? "bg-[#D97706]" : "bg-[#0E7C66]"}`} style={{ width: `${Math.min(100, Math.max(meter * 100, meter > 0 ? 2 : 0))}%` }} />
        </dd>
      )}
      <dd className="mt-2 font-dm text-xs text-[#5A6E84]">{note}</dd>
    </div>
  );
}
