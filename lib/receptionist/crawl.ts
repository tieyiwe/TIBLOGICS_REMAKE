import { tameHtml } from "@/lib/html/tame";
import { checkTargetUrl, readTextLimited, safeFetch } from "@/lib/ssrf";
import { MAX_EXTRA_PAGES, MAX_SITE_TEXT, PAGE_MAX_BYTES, PAGE_TIMEOUT_MS } from "./config";

// Reads a business's website for its receptionist: the home page plus up to
// 12 pages on the same host, preferring the ones a receptionist needs (about,
// services, prices, menu, contact, hours, FAQ, booking, locations).
//
// Every request goes through the internal-address guard (lib/ssrf.ts), each
// page is capped at 8 seconds and 1.5 MB, and the text kept is capped at
// about 60,000 characters in all. No DOM on the server: plain, bounded regexes.

const UA = "TIBLOGICS-Receptionist/1.0 (+https://tiblogics.com/tools/ai-receptionist)";

export type CrawlError = "invalid" | "private" | "unreachable" | "empty";
export type CrawledPage = { url: string; title: string };
export type CrawlResult =
  | { ok: true; origin: string; host: string; pages: CrawledPage[]; text: string; siteName: string }
  | { ok: false; error: CrawlError };

interface Fetched {
  url: URL;
  html: string;
}

/**
 * Test-only: the end-to-end tests install a fake internet here (like
 * globalThis.__agentReadyFetch for the AI agent check). Never set in production.
 */
type TestFetcher = (url: URL) => Promise<Response>;
export function testFetcher(): TestFetcher | null {
  return (globalThis as { __receptionistFetch?: TestFetcher }).__receptionistFetch ?? null;
}

/** checkTargetUrl, or a plain parse when the test fetcher is installed. */
export async function checkSiteUrl(raw: string): ReturnType<typeof checkTargetUrl> {
  if (testFetcher()) {
    try {
      return { ok: true, url: new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`) } as Awaited<ReturnType<typeof checkTargetUrl>>;
    } catch {
      return checkTargetUrl(raw);
    }
  }
  return checkTargetUrl(raw);
}

async function fetchHtml(url: URL, xml = false): Promise<Fetched | null> {
  try {
    const fake = testFetcher();
    const res = fake ? await fake(url) : await safeFetch(url, {
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", "Accept-Language": "en,fr;q=0.8" },
    });
    if (!res.ok) {
      res.body?.cancel().catch(() => {});
      return null;
    }
    const type = (res.headers.get("content-type") ?? "").toLowerCase();
    if (type && !(xml ? /xml|text\/plain/ : /html|text\/plain/).test(type)) {
      res.body?.cancel().catch(() => {});
      return null;
    }
    const raw = await readTextLimited(res, PAGE_MAX_BYTES);
    const html = xml ? raw : tameHtml(raw);
    let final = url;
    try {
      if (res.url) final = new URL(res.url);
    } catch {
      /* keep the requested URL */
    }
    return { url: final, html };
  } catch {
    // Timeouts, refused connections and redirects to internal addresses
    // (SsrfBlockedError) all mean: this page is skipped.
    return null;
  }
}

// ── Text ─────────────────────────────────────────────────────────────────────

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", ecirc: "ê", ocirc: "ô", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: "-", mdash: "-", hellip: "...", euro: "€" };

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 31 && code < 0x110000 ? String.fromCodePoint(code) : " ";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function titleOf(html: string): string {
  return decode(/<title[^>]*>([\s\S]{0,300}?)<\/title>/i.exec(html)?.[1] ?? "").replace(/\s+/g, " ").trim().slice(0, 140);
}

function metaDescription(html: string): string {
  const m =
    /<meta[^>]+name=["']description["'][^>]*content=["']([^"']{0,400})["']/i.exec(html) ??
    /<meta[^>]+content=["']([^"']{0,400})["'][^>]*name=["']description["']/i.exec(html);
  return decode(m?.[1] ?? "").replace(/\s+/g, " ").trim();
}

function siteNameOf(html: string): string {
  const m =
    /<meta[^>]+property=["']og:site_name["'][^>]*content=["']([^"']{0,120})["']/i.exec(html) ??
    /<meta[^>]+content=["']([^"']{0,120})["'][^>]*property=["']og:site_name["']/i.exec(html);
  return decode(m?.[1] ?? "").trim();
}

/** Business facts in structured data (hours, address, phone), kept as text. */
function jsonLdText(html: string): string {
  const out: string[] = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(html)) && n++ < 6) {
    const s = m[1].replace(/\s+/g, " ").trim();
    if (/openingHours|address|telephone|priceRange|LocalBusiness|Restaurant|Organization|Service|Offer/i.test(s)) out.push(s.slice(0, 2500));
  }
  return out.join("\n").slice(0, 4000);
}

/** Contact links a footer often holds (kept even when the footer text is dropped). */
function contactLinks(html: string): string[] {
  const out = new Set<string>();
  const re = /href=["'](tel:[^"']{3,40}|mailto:[^"'?]{3,120}|https?:\/\/(?:wa\.me|api\.whatsapp\.com|calendly\.com|[a-z0-9.-]*(?:booking|book|reserv|resy|opentable|squareup|setmore|acuityscheduling|simplybook|fresha|vagaro|zenoti|planity|doctolib|treatwell)[a-z0-9.-]*)[^"']{0,200})["']/gi;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(html)) && n++ < 200) {
    out.add(decode(m[1]).trim());
    if (out.size >= 15) break;
  }
  return [...out];
}

/** Readable text: no scripts, styles, navigation or (unless asked) footer. */
export function readableText(html: string, keepFooter: boolean): string {
  let body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  body = body
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|iframe|canvas|select|button)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, " ")
    .replace(/<(div|section|aside|ul)\b[^>]*\b(?:role=["']navigation["']|(?:id|class)=["'][^"']*\b(?:cookie|consent|gdpr)[^"']*["'])[^>]*>[\s\S]*?<\/\1>/gi, " ");
  if (!keepFooter) body = body.replace(/<footer\b[\s\S]*?<\/footer>/gi, " ");
  const text = body
    .replace(/<(br|hr)\b[^>]*>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|header|footer|dd|dt|table|ul|ol|blockquote|address)>/gi, "\n")
    .replace(/<(td|th)\b[^>]*>/gi, " | ")
    .replace(/<[^>]+>/g, " ");
  const lines = decode(text)
    .split("\n")
    .map((l) => l.replace(/[ \t\f\v ]+/g, " ").replace(/^\s*\|\s*/, "").trim())
    .filter((l) => l.length > 1);
  // Repeated lines (menus that escaped, "Read more") add nothing.
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of lines) {
    const k = l.toLowerCase();
    if (l.length < 60 && seen.has(k)) continue;
    seen.add(k);
    out.push(l);
  }
  return out.join("\n");
}

// ── Links ────────────────────────────────────────────────────────────────────

const PREFERRED = [
  /about|a-propos|apropos|qui-sommes|notre-histoire|our-story|who-we-are|team|equipe/,
  /services?|prestations|offres?|what-we-do|solutions|treatments|soins|products?|produits/,
  /pric|tarif|prix|rates|packages|forfaits|fees|plans/,
  /menu|carte/,
  /contact|nous-joindre|joindre|reach-us|get-in-touch/,
  /hours|horaires|heures|opening/,
  /faq|questions|aide|help/,
  /book|booking|reserv|rendez-vous|rdv|appointment|schedule|prendre/,
  /locations?|find-us|adresse|address|directions|nous-trouver|stores?|magasins|succursales/,
  /policy|policies|politique|conditions|terms|shipping|livraison|returns|retours|refund|rembourse/,
];
const SKIP = /\/(wp-admin|wp-login|login|signin|sign-in|register|account|cart|panier|checkout|tag|tags|author|feed|search|recherche|cdn-cgi)(\/|\.|$)|\.(pdf|jpe?g|png|gif|webp|svg|zip|mp4|mp3|docx?|xlsx?|pptx?|xml|json|css|js|ics)$/i;

function hostKey(h: string) {
  return h.toLowerCase().replace(/^www\./, "");
}

function linksOf(html: string, base: URL): Array<{ url: URL; score: number; depth: number }> {
  const out = new Map<string, { url: URL; score: number; depth: number }>();
  const re = /<a\b[^>]*?href=["']([^"'#][^"']{0,400})["'][^>]*>([\s\S]{0,400}?)<\/a>/gi;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(html)) && n++ < 2000) {
    let u: URL;
    try {
      u = new URL(decode(m[1]).trim(), base);
    } catch {
      continue;
    }
    if ((u.protocol !== "https:" && u.protocol !== "http:") || hostKey(u.hostname) !== hostKey(base.hostname)) continue;
    u.hash = "";
    u.search = "";
    if (SKIP.test(u.pathname)) continue;
    const path = u.pathname.replace(/\/+$/, "") || "/";
    if (path === "/" || path === base.pathname.replace(/\/+$/, "")) continue;
    const key = path.toLowerCase();
    const label = decode(m[2].replace(/<[^>]+>/g, " ")).toLowerCase();
    const hay = `${key} ${label.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "-")}`;
    const score = PREFERRED.reduce((s, re2) => s + (re2.test(hay) ? 1 : 0), 0);
    const depth = path.split("/").filter(Boolean).length;
    const prev = out.get(key);
    if (!prev || score > prev.score) out.set(key, { url: u, score, depth });
  }
  return [...out.values()];
}

// ── Fallbacks ────────────────────────────────────────────────────────────────

/** The home page, trying what a browser's address bar would: again, with or without www, then http. */
async function fetchHome(url: URL): Promise<Fetched | null> {
  const tries: URL[] = [url, url];
  const alt = new URL(url);
  alt.hostname = /^www\./i.test(url.hostname) ? url.hostname.replace(/^www\./i, "") : `www.${url.hostname}`;
  tries.push(alt);
  if (url.protocol === "https:") {
    const plain = new URL(url);
    plain.protocol = "http:";
    tries.push(plain);
  }
  const deadline = Date.now() + 25_000;
  for (const u of tries) {
    if (Date.now() > deadline) break;
    // Every address goes through the same internal-address guard.
    const check = await checkSiteUrl(u.toString());
    if (!check.ok) continue;
    const got = await fetchHtml(check.url);
    if (got) return got;
  }
  return null;
}

/** Same-site pages from /sitemap.xml, for sites whose menu is drawn by scripts. */
async function sitemapPages(base: URL): Promise<URL[]> {
  const read = async (u: URL) => {
    const got = await fetchHtml(u, true);
    return [...(got?.html ?? "").matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]{1,500})/gi)].slice(0, 500).map((m) => decode(m[1]));
  };
  const same = (raw: string) => {
    try {
      const u = new URL(raw);
      return hostKey(u.hostname) === hostKey(base.hostname) && /^https?:$/.test(u.protocol) ? u : null;
    } catch {
      return null;
    }
  };
  let locs = await read(new URL("/sitemap.xml", base));
  // An index of sitemaps: open the one most likely to list the pages.
  const children = locs.filter((l) => /\.xml$/i.test(l));
  if (children.length) {
    const pick = same(children.find((c) => /page/i.test(c)) ?? children[0]);
    locs = [...locs.filter((l) => !/\.xml$/i.test(l)), ...(pick ? await read(pick) : [])];
  }
  const html = locs.map(same).filter((u): u is URL => !!u && !SKIP.test(u.pathname)).map((u) => `<a href="${u.pathname}">x</a>`).join("");
  return choosePages(html, base);
}

/** Text a script-built page still carries in its HTML: its description, its <noscript>, its page data. */
function hiddenText(html: string): string {
  const out: string[] = [];
  const og = /<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']{0,400})["']/i.exec(html)?.[1];
  if (og) out.push(decode(og));
  for (const m of [...html.matchAll(/<noscript[^>]*>([\s\S]{0,20000}?)<\/noscript>/gi)].slice(0, 5)) out.push(readableText(m[1], true));
  const data = /<script[^>]+id=["']__(?:NEXT|NUXT)_DATA__["'][^>]*>([\s\S]{0,400000}?)<\/script>/i.exec(html)?.[1];
  if (data) {
    // Sentences only: strings with spaces, not ids, classes or addresses.
    for (const m of [...data.matchAll(/"((?:[^"\\]|\\.){12,600})"/g)].slice(0, 4000)) {
      const s = m[1].replace(/\\n/g, " ").replace(/\\u003c[^>]*?\\u003e|<[^>]+>/gi, " ").replace(/\\(.)/g, "$1").trim();
      if (/\s\S+\s/.test(s) && !/[{};]|^https?:/.test(s)) out.push(s);
    }
  }
  return [...new Set(out)].join("\n").slice(0, 12_000);
}

/** Is the bot's chat line on the home page of this website? */
export async function findOnSite(website: string, publicId: string): Promise<"found" | "missing" | "unreachable"> {
  const check = await checkSiteUrl(website);
  if (!check.ok) return "unreachable";
  const home = await fetchHome(check.url);
  if (!home) return "unreachable";
  return home.html.includes("/api/receptionist/embed.js") && home.html.includes(publicId) ? "found" : "missing";
}

/** The pages to read after the home page: preferred ones first, then short paths. */
export function choosePages(html: string, base: URL): URL[] {
  const all = linksOf(html, base);
  const preferred = all.filter((l) => l.score > 0).sort((a, b) => b.score - a.score || a.depth - b.depth);
  const rest = all.filter((l) => l.score === 0 && l.depth <= 2).sort((a, b) => a.depth - b.depth);
  return [...preferred, ...rest].slice(0, MAX_EXTRA_PAGES).map((l) => l.url);
}

/** Readable text, plus what a nearly empty (script-built) page hides. */
function withHidden(html: string, keepFooter: boolean): string {
  const text = readableText(html, keepFooter);
  return text.length >= 400 ? text : [text, hiddenText(html)].filter(Boolean).join("\n");
}

// ── Crawl ────────────────────────────────────────────────────────────────────

export async function crawlSite(raw: string): Promise<CrawlResult> {
  const check = await checkSiteUrl(raw);
  if (!check.ok) return { ok: false, error: check.reason === "private" ? "private" : check.reason === "scheme" ? "invalid" : "unreachable" };

  const home = await fetchHome(check.url);
  if (!home) return { ok: false, error: "unreachable" };

  const base = home.url;
  let extra = choosePages(home.html, base);
  if (extra.length < 3) {
    const known = new Set(extra.map((u) => u.pathname));
    extra = [...extra, ...(await sitemapPages(base)).filter((u) => !known.has(u.pathname))].slice(0, MAX_EXTRA_PAGES);
  }

  // Four at a time: polite to a small business's server, and done in time.
  const results: Array<Fetched | null> = new Array(extra.length).fill(null);
  let next = 0;
  const deadline = Date.now() + 60_000;
  await Promise.all(
    Array.from({ length: Math.min(4, extra.length) }, async () => {
      while (next < extra.length && Date.now() < deadline) {
        const i = next++;
        results[i] = await fetchHtml(extra[i]);
      }
    }),
  );

  const pages: CrawledPage[] = [];
  const parts: string[] = [];
  let total = 0;
  const add = (url: URL, title: string, body: string, perPage: number) => {
    if (total >= MAX_SITE_TEXT || !body.trim()) return;
    const room = Math.min(perPage, MAX_SITE_TEXT - total);
    const chunk = `### PAGE: ${url.toString()}${title ? ` (${title})` : ""}\n${body.slice(0, room)}`;
    parts.push(chunk);
    total += chunk.length;
    pages.push({ url: url.toString(), title });
  };

  // The home page keeps its footer (where hours, address and phone usually are),
  // its description, structured data and contact links.
  const homeTitle = titleOf(home.html);
  const ld = jsonLdText(home.html);
  const homeLinks = contactLinks(home.html);
  const homeBits = [
    metaDescription(home.html),
    withHidden(home.html, true),
    ld ? `Structured data: ${ld}` : "",
    homeLinks.length ? `Links: ${homeLinks.join(" ; ")}` : "",
  ].filter(Boolean);
  add(base, homeTitle, homeBits.join("\n"), 16_000);

  const seen = new Set([base.pathname.replace(/\/+$/, "").toLowerCase() || "/"]);
  for (const r of results) {
    if (!r || hostKey(r.url.hostname) !== hostKey(base.hostname)) continue;
    const key = r.url.pathname.replace(/\/+$/, "").toLowerCase() || "/";
    if (seen.has(key)) continue;
    seen.add(key);
    const links = contactLinks(r.html);
    const body = [withHidden(r.html, false), links.length ? `Links: ${links.join(" ; ")}` : ""].filter(Boolean).join("\n");
    add(r.url, titleOf(r.html), body, 9_000);
  }

  const text = parts.join("\n\n");
  if (text.replace(/### PAGE:[^\n]*\n/g, "").trim().length < 80) return { ok: false, error: "empty" };
  return { ok: true, origin: base.origin, host: hostKey(base.hostname), pages, text, siteName: siteNameOf(home.html) };
}
