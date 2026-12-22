import prisma from "@/lib/prisma";
import { ensureReceptionistTables } from "./db";
import { isLiveBot } from "./config";
import { parseSettings } from "./knowledge";
import { looksLikePublicId } from "./token";

// Who may show a receptionist chat page (/receptionist/[publicId]) in an
// iframe. A live (paid) bot: its own business's website with its subdomains,
// plus up to three sites its owner listed; nothing else, so nobody can run a customer's assistant on another site and
// spend its monthly messages. A demo or unknown bot: only our own pages.
// Used by proxy.ts, which sets the page's Content-Security-Policy.

const cache = new Map<string, { at: number; value: string }>();
const TTL_MS = 60_000;

/** The frame-ancestors sources for one bot (cached a minute). */
export async function frameAncestorsFor(publicId: string): Promise<string> {
  if (!looksLikePublicId(publicId)) return "'self'";
  const hit = cache.get(publicId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  let value = "'self'";
  try {
    await ensureReceptionistTables();
    const bot = await prisma.receptionistBot.findUnique({ where: { publicId }, select: { domain: true, plan: true, subscriptionStatus: true, currentPeriodEnd: true, settings: true } });
    const host = bot?.domain?.toLowerCase().replace(/^www\./, "") ?? "";
    // Only a plain hostname makes it into the header (no spaces, quotes or ;).
    if (bot && isLiveBot(bot) && /^[a-z0-9.-]{1,253}$/.test(host) && host.includes(".")) {
      // "http:" also matches https (CSP upgrade), and covers small sites
      // still without a certificate.
      const own = `http://${host} https://${host} http://*.${host} https://*.${host}`;
      const added = parseSettings(bot.settings).sites.flatMap((s) => [`http://${s}`, `https://${s}`, `http://www.${s}`, `https://www.${s}`]);
      value = ["'self'", own, ...added].join(" ");
    }
  } catch (err) {
    console.error("[receptionist/frame]", err instanceof Error ? err.message : err);
  }
  if (cache.size > 5000) cache.clear();
  cache.set(publicId, { at: Date.now(), value });
  return value;
}

/** Forget a bot's cached value (its owner just changed the allowed sites). */
export const forgetFrame = (publicId: string) => void cache.delete(publicId);

/** The whole policy for the chat page: the site's rules, with per-bot framing. */
export function chatPagePolicy(frameAncestors: string): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' https: data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
}
