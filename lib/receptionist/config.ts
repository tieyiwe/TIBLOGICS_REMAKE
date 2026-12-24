import { SITE_URL } from "@/lib/seo/site";

// Instant AI Receptionist: limits, price and the URLs it hands out.
//
//   RECEPTIONIST_PRICE_CENTS        monthly price to go live (default 3900 = $39)
//   STRIPE_RECEPTIONIST_PRICE_ID    optional pre-created Stripe Price; when
//                                   absent the checkout sends the amount inline
//   RECEPTIONIST_MONTHLY_MESSAGES   live messages per bot per month (default 1500)
//   RECEPTIONIST_DAILY_BUILD_CAP    builds and rebuilds per day, whole site (default 100)

export const RECEPTIONIST_PATH = "/tools/ai-receptionist";

/** Demo chat: messages per bot in total, and per visitor address per day. */
export const DEMO_MESSAGES_PER_BOT = 30;
export const DEMO_MESSAGES_PER_IP_DAY = 30;
/** Builds per visitor address per day. */
export const BUILDS_PER_IP_DAY = 3;
/** Live chat: messages per visitor address per bot per hour. */
export const LIVE_MESSAGES_PER_IP_HOUR = 60;
/** Leads: per visitor address per hour, and per bot per day. */
export const LEADS_PER_IP_HOUR = 5;
export const LEADS_PER_BOT_DAY = 40;
/** "Rebuild from my website": once per this many hours. */
export const REBUILD_COOLDOWN_HOURS = 24;
/** A build still "building" after this long died with its process. */
export const STALE_BUILD_MINUTES = 10;

/** Chat bounds. */
export const MAX_USER_MESSAGE = 500;
export const MAX_HISTORY = 10;

/** Crawl bounds. */
export const MAX_EXTRA_PAGES = 12;
export const PAGE_TIMEOUT_MS = 8_000;
export const PAGE_MAX_BYTES = 1_500_000;
export const MAX_SITE_TEXT = 60_000;

function intEnv(name: string, fallback: number, min = 1): number {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n >= min ? n : fallback;
}

export const priceCents = () => intEnv("RECEPTIONIST_PRICE_CENTS", 3900, 100);
export const monthlyMessageCap = () => intEnv("RECEPTIONIST_MONTHLY_MESSAGES", 1500);
export const dailyBuildCap = () => intEnv("RECEPTIONIST_DAILY_BUILD_CAP", 100);
export const stripePriceId = () => process.env.STRIPE_RECEPTIONIST_PRICE_ID?.trim() || undefined;

/** "YYYY-MM" in UTC: the month live messages are counted against. */
export const monthKeyOf = (d = new Date()) => d.toISOString().slice(0, 7);

/** Live plan and a subscription Stripe says is paid up. */
export const LIVE_STATUSES = new Set(["active", "trialing"]);
/**
 * A card that fails at renewal does not take the chat off the customer's
 * site the same minute: it keeps answering for about a week while Stripe
 * retries. At a failed renewal the period has already moved on, so the week
 * is counted from its start (its end, less a month, plus 7 days).
 */
const GRACE_BEFORE_PERIOD_END_MS = 23 * 86_400_000;
export function inPaymentGrace(b: { plan: string; subscriptionStatus: string | null; currentPeriodEnd: Date | null }): boolean {
  return (
    b.plan === "live" && b.subscriptionStatus === "past_due" && !!b.currentPeriodEnd &&
    Date.now() < b.currentPeriodEnd.getTime() - GRACE_BEFORE_PERIOD_END_MS
  );
}
export function isLiveBot(b: { plan: string; subscriptionStatus: string | null; currentPeriodEnd: Date | null }): boolean {
  return b.plan === "live" && (LIVE_STATUSES.has(b.subscriptionStatus ?? "") || inPaymentGrace(b));
}

/** Where links in emails and Stripe redirects point (the running site). */
export function appBase(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? SITE_URL).replace(/\/$/, "");
}

export const manageUrl = (token: string) => `${appBase()}${RECEPTIONIST_PATH}/m/${token}`;

/** The receptionist's own chat page: works as a plain link, nothing to install. */
export function chatLink(publicId: string): string {
  return `${SITE_URL}/receptionist/${publicId}`;
}

/**
 * The one line a customer pastes into their site. Only the public id is in
 * it, and it sits in the address: tag managers and "optimiser" plugins often
 * drop data- attributes. (Lines from before, with data-bot, keep working.)
 */
export function embedCode(publicId: string): string {
  return `<script src="${SITE_URL}/api/receptionist/embed.js?bot=${publicId}" async></script>`;
}
