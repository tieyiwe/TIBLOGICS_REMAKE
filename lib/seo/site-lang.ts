// Indexable language URLs for the main marketing pages: /services?lang=fr,
// /?lang=sw... The site's language is otherwise a cookie on one URL, and
// crawlers (Google, Bing, ChatGPT's and Perplexity's) send no cookie, so they
// only ever saw English: no French or Swahili results anywhere. With these,
// each page exists once per language, with hreflang between them
// (lib/seo/meta.ts) and in the sitemap. proxy.ts reads ?lang= on these paths
// and the whole page renders in that language. English stays the plain URL.
// Client-safe (the language switcher reads it too).

import type { Locale } from "@/lib/i18n/config";

// Swahili is off for now (lib/i18n/config.ts ENABLED_LOCALES).
export const SITE_LANGS: readonly Locale[] = ["en", "fr"];

/** The pages with a URL per language. */
export const MULTILINGUAL_PATHS: ReadonlySet<string> = new Set([
  "/",
  "/services",
  "/services/get-started",
  "/ai-visibility",
  "/about",
  "/contact",
  "/book",
  "/tools",
  "/tools/scanner",
  "/tools/ai-agent-ready",
  "/tools/ai-answers",
  "/tools/ai-receptionist",
  "/tools/ai-policy",
  "/tools/calculator",
  "/tools/readiness-monitor",
  "/tools/automation-blueprint",
  "/tools/toolkit-live",
  "/ai-vs-humans",
  "/events",
  "/products",
  "/tilo-vision-scholarship",
]);

/** The ?lang= value of one of these pages, or null (English or not given). */
export function siteLangParam(v: string | null | undefined): "fr" | "sw" | null {
  return v === "fr" ? v : null;
}

/** The URL of a multilingual page in a language. */
export function siteLangPath(path: string, locale: Locale | null | undefined): string {
  return locale === "fr" ? `${path}?lang=${locale}` : path;
}

/** hreflang map: English (also the default), French and Swahili. */
export function siteAlternates(path: string): Record<string, string> {
  return { en: path, fr: siteLangPath(path, "fr"), "x-default": path };
}
