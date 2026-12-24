import { z } from "zod";

// What an assistant knows (built from the site) and what its owner changed.
// Both are parsed leniently: a field the model got wrong becomes empty rather
// than failing the whole build, and every string and list is capped.

const text = (max: number) =>
  z
    .unknown()
    .transform((v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : typeof v === "number" ? String(v) : ""));

/** A list of items, each parsed on its own; invalid ones are dropped. */
function list<T>(item: z.ZodType<T>, max: number) {
  return z.unknown().transform((v) => {
    if (!Array.isArray(v)) return [] as T[];
    const out: T[] = [];
    for (const x of v) {
      const r = item.safeParse(x);
      if (r.success) out.push(r.data);
      if (out.length >= max) break;
    }
    return out;
  });
}

const httpUrl = z.unknown().transform((v) => {
  if (typeof v !== "string") return "";
  const s = v.trim().slice(0, 300);
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
});

const email = z.unknown().transform((v) => (typeof v === "string" && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(v.trim()) ? v.trim().slice(0, 120) : ""));
const phone = z.unknown().transform((v) => (typeof v === "string" && /\d{3}/.test(v) ? v.replace(/[^\d+()\s.-]/g, "").trim().slice(0, 40) : ""));

const KEYS = ["businessName", "summary", "services", "hours", "locations", "contact", "faqs", "policies", "languages", "greeting", "audience", "highlights", "offers", "process", "topics"] as const;
const CONTACT_KEYS = ["phone", "email", "whatsapp", "bookingUrl"] as const;

/** Every expected key present (as null when missing), so the lenient fields below always run. */
function withKeys(v: unknown, keys: readonly string[]): unknown {
  if (!v || typeof v !== "object" || Array.isArray(v)) return v;
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = (v as Record<string, unknown>)[k] ?? null;
  return out;
}

const service = z
  .preprocess((v) => withKeys(v, ["name", "description", "price", "url"]), z.object({ name: text(120), description: text(600), price: text(120), url: httpUrl }))
  .refine((s) => s.name.length > 0);
const faq = z
  .preprocess((v) => withKeys(v, ["q", "a"]), z.object({ q: text(200), a: text(800) }))
  .refine((f) => f.q.length > 0 && f.a.length > 0);
const topic = z
  .preprocess((v) => withKeys(v, ["title", "content", "url"]), z.object({ title: text(120), content: text(1500), url: httpUrl }))
  .refine((x) => x.title.length > 0 && x.content.length > 0);
const nonEmpty = (max: number) => text(max).refine((s) => s.length > 0);

export const KnowledgeSchema = z.preprocess(
  (v) => withKeys(v, KEYS),
  z.object({
    businessName: text(120),
    summary: text(1200),
    services: list(service, 40),
    hours: text(600),
    locations: list(nonEmpty(200), 10),
    contact: z
      .preprocess((v) => withKeys(v, CONTACT_KEYS), z.object({ phone, email, whatsapp: phone, bookingUrl: httpUrl }))
      .catch({ phone: "", email: "", whatsapp: "", bookingUrl: "" }),
    faqs: list(faq, 30),
    policies: list(nonEmpty(400), 15),
    languages: list(nonEmpty(40), 8),
    greeting: text(300),
    // The deeper layer: what a good receptionist also knows by heart.
    audience: text(500),
    highlights: list(nonEmpty(300), 12),
    offers: list(nonEmpty(300), 10),
    process: text(900),
    /** Everything else the site explains, one subject at a time, with its page. */
    topics: list(topic, 25),
  }),
);

export type Knowledge = z.output<typeof KnowledgeSchema>;
export type Contact = Knowledge["contact"];

export function parseKnowledge(raw: unknown): Knowledge | null {
  const r = KnowledgeSchema.safeParse(raw ?? null);
  return r.success ? r.data : null;
}

// ── The owner's edits ────────────────────────────────────────────────────────

export const SETTINGS_LIMITS = { greeting: 300, hours: 600, faqs: 20, q: 200, a: 800, email: 200, sites: 3 } as const;

/**
 * "https://www.Shop.example.com/path" -> "shop.example.com"; null when it is
 * not a public website name. Goes into a security header, so strict.
 */
export function siteHost(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 300) return null;
  try {
    const v = raw.trim();
    const h = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    return h.length <= 253 && /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(h) ? h : null;
  } catch {
    return null;
  }
}

const line = (max: number) => z.string().trim().max(max);
const lines = (max: number, n: number) => z.array(line(max)).max(n).transform((v) => v.filter(Boolean));
const looseUrl = line(300).transform((v, ctx) => {
  if (!v) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    if ((u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".")) return u.toString();
  } catch {
    /* below */
  }
  ctx.addIssue({ code: "custom", message: "url" });
  return "";
});
const phoneInput = line(40).refine((v) => !v || (/^[+\d()\s.-]+$/.test(v) && (v.match(/\d/g)?.length ?? 0) >= 5));

/**
 * Sections of the knowledge base the owner rewrote. A section that is here
 * replaces the website's, and survives a rebuild; one that is not follows
 * the website.
 */
const FactsInput = z.object({
  summary: line(1200).optional(),
  audience: line(500).optional(),
  highlights: lines(300, 12).optional(),
  offers: lines(300, 10).optional(),
  process: line(900).optional(),
  services: z.array(z.object({ name: line(120), description: line(600), price: line(120), url: looseUrl.optional().default("") })).max(40).transform((v) => v.filter((x) => x.name)).optional(),
  locations: lines(200, 10).optional(),
  contact: z.object({ phone: phoneInput, email: z.union([z.literal(""), line(120).email()]), whatsapp: phoneInput, bookingUrl: looseUrl }).optional(),
  policies: lines(400, 15).optional(),
  topics: z.array(z.object({ title: line(120), content: line(1500), url: looseUrl.optional().default("") })).max(25).transform((v) => v.filter((x) => x.title && x.content)).optional(),
  faqs: z.array(z.object({ q: line(200), a: line(800) })).max(30).transform((v) => v.filter((x) => x.q && x.a)).optional(),
});
export type Facts = z.output<typeof FactsInput>;

/** The assistant's own name, as one plain line (it is shown, and put in its instructions). */
export const AssistantName = z
  .string()
  .max(40)
  .transform((s) => s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e<>{}[\]"`]+/g, " ").replace(/\s+/g, " ").trim());

/** What the manage page posts. Strict: bad input is refused with a message. */
export const SettingsInput = z.object({
  /** "" = no name of its own: the chat carries the business's name. */
  name: AssistantName.optional().default(""),
  greeting: z.string().trim().max(SETTINGS_LIMITS.greeting),
  hoursOverride: z.string().trim().max(SETTINGS_LIMITS.hours),
  leadEmail: z.union([z.literal(""), z.string().trim().toLowerCase().max(SETTINGS_LIMITS.email).email()]),
  extraFaqs: z
    .array(z.object({ q: z.string().trim().min(1).max(SETTINGS_LIMITS.q), a: z.string().trim().min(1).max(SETTINGS_LIMITS.a) }))
    .max(SETTINGS_LIMITS.faqs),
  facts: FactsInput.optional().default({}),
  /** The chat's colour ("" = the default) and the corner its button sits in. */
  color: z.union([z.literal(""), z.string().regex(/^#[0-9a-fA-F]{6}$/)]).optional().default(""),
  position: z.enum(["right", "left"]).optional().default("right"),
  /** A small greeting next to the button, once per visit. */
  teaser: z.boolean().optional().default(true),
  /** Other websites of the business that may show the chat. */
  sites: z
    .array(z.string().max(300))
    .max(SETTINGS_LIMITS.sites)
    .optional()
    .default([])
    .transform((v, ctx) => {
      const out: string[] = [];
      for (const raw of v) {
        if (!raw.trim()) continue;
        const h = siteHost(raw);
        if (!h) ctx.addIssue({ code: "custom", message: "site" });
        else if (!out.includes(h)) out.push(h);
      }
      return out;
    }),
});
export type Settings = z.output<typeof SettingsInput>;

export const EMPTY_SETTINGS: Settings = { name: "", greeting: "", hoursOverride: "", leadEmail: "", extraFaqs: [], color: "", position: "right", teaser: true, sites: [], facts: {} };

/** Stored settings, read back leniently. */
export function parseSettings(raw: unknown): Settings {
  const r = SettingsInput.safeParse(raw ?? {});
  return r.success ? r.data : EMPTY_SETTINGS;
}

/** The knowledge the assistant answers from: the site's, with the owner's edits on top. */
export function effectiveKnowledge(k: Knowledge | null, s: Settings, fallbackName: string): Knowledge {
  const base: Knowledge = k ?? {
    businessName: "", summary: "", services: [], hours: "", locations: [],
    contact: { phone: "", email: "", whatsapp: "", bookingUrl: "" }, faqs: [], policies: [], languages: [], greeting: "",
    audience: "", highlights: [], offers: [], process: "", topics: [],
  };
  const { faqs: ownFaqs, ...facts } = s.facts;
  return {
    ...base,
    ...facts,
    businessName: base.businessName || fallbackName,
    hours: s.hoursOverride || base.hours,
    greeting: s.greeting || base.greeting,
    faqs: [...s.extraFaqs, ...(ownFaqs ?? base.faqs)].slice(0, 50),
  };
}

/** The contact details safe to show a visitor (from the business's own site, or its owner). Pass the effective knowledge. */
export function publicContact(k: Knowledge | null): Contact {
  return k?.contact ?? { phone: "", email: "", whatsapp: "", bookingUrl: "" };
}

/** May this website show the bot's chat? Its own domain with subdomains, or one the owner added. */
export function siteAllowed(host: string, domain: string, s: Settings): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  const own = domain.toLowerCase().replace(/^www\./, "");
  return h === own || h.endsWith(`.${own}`) || s.sites.includes(h);
}

/**
 * Up to four opening questions this assistant can actually answer: the
 * owner's own first, then the usual ones, each only when the facts cover it.
 * `sameLang`: the visitor reads the owner's language.
 */
export function suggestionsFor(k: Knowledge, s: Settings, t: (key: string) => string, sameLang = true): string[] {
  const own = sameLang ? s.extraFaqs.map((f) => f.q).filter((q) => q.length <= 60).slice(0, 2) : [];
  const usual = [
    k.services.length > 0 && t("tools.rcp.chat.ask.services"),
    k.services.some((x) => x.price) && t("tools.rcp.chat.ask.prices"),
    !!k.hours && t("tools.rcp.chat.ask.hours"),
    !!k.contact.bookingUrl && t("tools.rcp.chat.ask.book"),
    k.locations.length > 0 && t("tools.rcp.chat.ask.where"),
    t("tools.rcp.chat.ask.contact"),
  ].filter((x): x is string => typeof x === "string");
  return [...own, ...usual].slice(0, 4);
}

/**
 * The knowledge base as the assistant reads it: plain sections, the ones
 * asked about most first, empty ones listed as unknown so it never guesses.
 */
export function knowledgeDoc(k: Knowledge): string {
  const out: string[] = [];
  const unknown: string[] = [];
  const add = (title: string, body: string | string[]) => {
    const text = Array.isArray(body) ? body.map((x) => `- ${x}`).join("\n") : body;
    if (text) out.push(`## ${title}\n${text}`);
    else unknown.push(title.toLowerCase());
  };
  const page = (url: string) => (url ? ` [page: ${url}]` : "");
  add("About the business", k.summary);
  add("Opening hours", k.hours);
  add("Contact", [
    k.contact.phone && `Phone: ${k.contact.phone}`,
    k.contact.email && `Email: ${k.contact.email}`,
    k.contact.whatsapp && `WhatsApp: ${k.contact.whatsapp}`,
    k.contact.bookingUrl && `Online booking: ${k.contact.bookingUrl}`,
  ].filter((x): x is string => !!x));
  add("Locations", k.locations);
  add("Services and prices", k.services.map((s) => `${s.name}${s.price ? ` | price: ${s.price}` : " | price: not stated"}${s.description ? ` | ${s.description}` : ""}${page(s.url)}`));
  add("Current offers", k.offers);
  add("How it works for a customer", k.process);
  add("Who it is for", k.audience);
  add("Why customers choose it", k.highlights);
  add("Policies", k.policies);
  add("Questions and answers", k.faqs.map((f) => `Q: ${f.q}\n  A: ${f.a}`));
  if (k.topics.length) out.push(`## More about the business\n${k.topics.map((x) => `### ${x.title}${page(x.url)}\n${x.content}`).join("\n")}`);
  if (k.languages.length) out.push(`## Languages\n${k.languages.join(", ")}`);
  if (unknown.length) out.push(`## Not known (say so, never guess)\n${unknown.join(", ")}`);
  return out.join("\n\n");
}
