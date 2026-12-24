// AI Policy & Team Readiness Kit: a one-time paid kit (policy, staff quiz,
// one-page guide), written after payment.
//
//   POLICY_PRICE_CENTS   the price in US cents (default 7900, $79). Set it to
//                        0 to take the kit off sale (previews keep working,
//                        checkout refuses).

export { formatMoney } from "@/lib/blueprint/config";

export const MAX_ATTEMPTS = 3;
/** A generation that started this long ago and never finished is treated as dead. */
export const STALE_GENERATION_MINUTES = 15;
/** After the AI budget refused a run, wait this long before the next try. */
export const BUDGET_BACKOFF_MINUTES = 10;
/** Free previews per visitor address per day. */
export const PREVIEWS_PER_DAY = 10;

export function policyPrice(): number | null {
  const raw = process.env.POLICY_PRICE_CENTS;
  if (raw === undefined || raw.trim() === "") return 7900;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 100 ? n : null;
}

export const SITE = () => (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com").replace(/\/$/, "");

export const kitPath = (token: string) => `/tools/ai-policy/k/${token}`;
export const kitUrl = (token: string) => `${SITE()}${kitPath(token)}`;
