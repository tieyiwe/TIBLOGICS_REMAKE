// AI Answer Tracker settings (server side: reads the environment).
//
//   ANSWERS_REPORT_PRICE_CENTS  the full report's price (default 4900 = $49)
//   ANSWERS_FREE_DAILY_CAP      free checks across the site per 24 h (default 150)
//   OPENAI_API_KEY              set = ChatGPT is checked too; unset = Claude only
//   OPENAI_ANSWERS_MODEL        the ChatGPT model (default gpt-5-mini)

/** Free checks per visitor address per day. */
export const FREE_PER_IP_PER_DAY = 3;
/** The same business, place and question within this window shows the stored result. */
export const REUSE_HOURS = 24;
/** A run that started this long ago and never finished is treated as dead. */
export const STALE_MINUTES = 10;
export const MAX_ATTEMPTS = 3;

export function reportPriceCents(): number {
  const n = Number(process.env.ANSWERS_REPORT_PRICE_CENTS);
  return Number.isInteger(n) && n >= 100 ? n : 4900;
}

export function freeDailyCap(): number {
  const raw = process.env.ANSWERS_FREE_DAILY_CAP?.trim();
  if (!raw) return 150;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : 150;
}

export function chatGptEnabled(): boolean {
  return !!process.env.OPENAI_API_KEY;
}

export function openAiModel(): string {
  return process.env.OPENAI_ANSWERS_MODEL || "gpt-5-mini";
}

export const SITE = () => (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com").replace(/\/$/, "");
