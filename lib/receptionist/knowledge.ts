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

const KEYS = ["businessName", "summary", "services", "hours", "locations", "contact", "faqs", "policies", "languages", "greeting"] as const;
const CONTACT_KEYS = ["phone", "email", "whatsapp", "bookingUrl"] as const;

/** Every expected key present (as null when missing), so the lenient fields below always run. */
function withKeys(v: unknown, keys: readonly string[]): unknown {
  if (!v || typeof v !== "object" || Array.isArray(v)) return v;
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = (v as Record<string, unknown>)[k] ?? null;
  return out;
}

const service = z
  .preprocess((v) => withKeys(v, ["name", "description", "price"]), z.object({ name: text(120), description: text(400), price: text(80) }))
  .refine((s) => s.name.length > 0);
const faq = z
  .preprocess((v) => withKeys(v, ["q", "a"]), z.object({ q: text(200), a: text(800) }))
  .refine((f) => f.q.length > 0 && f.a.length > 0);
const nonEmpty = (max: number) => text(max).refine((s) => s.length > 0);

export const KnowledgeSchema = z.preprocess(
  (v) => withKeys(v, KEYS),
  z.object({
    businessName: text(120),
    summary: text(800),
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
  }),
);

export type Knowledge = z.output<typeof KnowledgeSchema>;
export type Contact = Knowledge["contact"];

export function parseKnowledge(raw: unknown): Knowledge | null {
  const r = KnowledgeSchema.safeParse(raw ?? null);
  return r.success ? r.data : null;
}

// ── The owner's edits ────────────────────────────────────────────────────────

export const SETTINGS_LIMITS = { greeting: 300, hours: 600, faqs: 20, q: 200, a: 800, email: 200 } as const;

/** What the manage page posts. Strict: bad input is refused with a message. */
export const SettingsInput = z.object({
  greeting: z.string().trim().max(SETTINGS_LIMITS.greeting),
  hoursOverride: z.string().trim().max(SETTINGS_LIMITS.hours),
  leadEmail: z.union([z.literal(""), z.string().trim().toLowerCase().max(SETTINGS_LIMITS.email).email()]),
  extraFaqs: z
    .array(z.object({ q: z.string().trim().min(1).max(SETTINGS_LIMITS.q), a: z.string().trim().min(1).max(SETTINGS_LIMITS.a) }))
    .max(SETTINGS_LIMITS.faqs),
});
export type Settings = z.output<typeof SettingsInput>;

export const EMPTY_SETTINGS: Settings = { greeting: "", hoursOverride: "", leadEmail: "", extraFaqs: [] };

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
  };
  return {
    ...base,
    businessName: base.businessName || fallbackName,
    hours: s.hoursOverride || base.hours,
    greeting: s.greeting || base.greeting,
    faqs: [...s.extraFaqs, ...base.faqs].slice(0, 50),
  };
}

/** The contact details safe to show a visitor (all came from the business's own site). */
export function publicContact(k: Knowledge | null): Contact {
  return k?.contact ?? { phone: "", email: "", whatsapp: "", bookingUrl: "" };
}
