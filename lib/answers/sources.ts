import type { SourceKind } from "./types";
import { hostOf } from "./match";

// What kind of site an assistant leaned on, for the "Why" section and the
// tips. Client-safe. Unknown sites are "other".

const KINDS: Array<[RegExp, Exclude<SourceKind, "you" | "other">]> = [
  [/(^|\.)(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|maps\.apple\.com|mapquest\.com|bing\.com\/maps|waze\.com|here\.com)$/, "maps"],
  [/(^|\.)(yelp\.[a-z.]+|tripadvisor\.[a-z.]+|trustpilot\.com|avis-verifies\.com|reviews\.io|consumeraffairs\.com|birdeye\.com|g2\.com|capterra\.[a-z.]+|glassdoor\.[a-z.]+|opentable\.[a-z.]+|thefork\.[a-z.]+|lafourchette\.com|healthgrades\.com|zocdoc\.com|ratemds\.com|doctolib\.[a-z.]+|vitals\.com|realself\.com|avvo\.com)$/, "reviews"],
  [/(^|\.)(yellowpages\.[a-z.]+|pagesjaunes\.[a-z.]+|yell\.com|bbb\.org|angi\.com|angieslist\.com|homeadvisor\.com|thumbtack\.com|houzz\.[a-z.]+|nextdoor\.[a-z.]+|foursquare\.com|manta\.com|chamberofcommerce\.com|superpages\.com|cylex\.[a-z.]+|hotfrog\.[a-z.]+|bark\.com|expertise\.com|threebestrated\.[a-z.]+|clutch\.co|justdial\.com|local\.ch|11880\.com|europages\.[a-z.]+|kompass\.com|mappy\.com|118712\.fr|canpages\.ca|411\.ca)$/, "directory"],
  [/(^|\.)(facebook\.com|instagram\.com|linkedin\.com|tiktok\.com|reddit\.com|x\.com|twitter\.com|youtube\.com|pinterest\.[a-z.]+|quora\.com)$/, "social"],
];

export function domainOf(url: string): string | null {
  return hostOf(url);
}

export function sourceKind(urlOrDomain: string, isOwn = false): SourceKind {
  if (isOwn) return "you";
  let h = urlOrDomain.toLowerCase();
  try {
    const u = new URL(/^https?:\/\//i.test(urlOrDomain) ? urlOrDomain : `https://${urlOrDomain}`);
    h = u.hostname.replace(/^www\./, "") + (u.pathname.startsWith("/maps") ? "/maps" : "");
  } catch {
    // keep as typed
  }
  if (/(^|\.)google\.[a-z.]+$/.test(h) && !h.endsWith("/maps")) return "other";
  for (const [re, kind] of KINDS) if (re.test(h)) return kind;
  return "other";
}

/** Only http(s) links are ever shown. */
export function safeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 2000) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
