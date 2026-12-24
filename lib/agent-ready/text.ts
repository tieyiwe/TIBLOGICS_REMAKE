import type { Check, CheckId } from "./scan";

// The sentence for one check's result, in the reader's language: the report
// page, the PDF and the email write it the same way.

export type T = (k: string, v?: Record<string, string | number>) => string;
const join = (v: unknown) => (Array.isArray(v) ? (v as string[]).join(", ") : "");

// Field names found missing (title, h1, lang, schema, sku...) in plain words.
const FIELDS = new Set(["title", "description", "h1", "lang", "name", "url", "logo", "contact", "schema", "price", "currency", "availability", "image", "sku"]);
export function friendlyList(v: unknown, t: T): string {
  const list = Array.isArray(v) ? (v as string[]) : typeof v === "string" ? v.split(/,\s*/) : [];
  return list.filter(Boolean).map((x) => (FIELDS.has(x) ? t(`tools.agent.field.${x}`) : x)).join(", ");
}
/** A fix step's values with the "missing" list in plain words. */
export function friendlyVars(vars: Record<string, string> | undefined, t: T): Record<string, string> {
  if (!vars) return {};
  return vars.missing !== undefined ? { ...vars, missing: friendlyList(vars.missing, t) } : vars;
}

export function checkText(c: Pick<Check, "id" | "status" | "facts">, t: T): string {
  const f = c.facts;
  const k = `tools.agent.check.${c.id}`;
  const ok = c.status === "pass";
  switch (c.id as CheckId) {
    case "assistants":
    case "search":
      return ok ? t(`${k}.pass`, { total: Number(f.total) }) : t(`${k}.issue`, { agents: [join(f.blocked), join(f.partial)].filter(Boolean).join(", ") });
    case "firewall":
      if (f.inconclusive) return t(`${k}.inconclusive`);
      if (c.status === "info") return t(`${k}.info`, { agents: join(f.refused) });
      return ok ? t(`${k}.pass`) : t(`${k}.issue`, { agents: join(f.refusedUseful) });
    case "training":
      return join(f.blocked) ? t(`${k}.some`, { agents: join(f.blocked) }) : t(`${k}.none`);
    case "rendered":
      return t(ok ? `${k}.pass` : `${k}.issue`, { words: Number(f.words) });
    case "speed":
      return t(ok ? `${k}.pass` : `${k}.issue`, { ms: Number(f.ms) });
    case "basics":
    case "social":
      return ok ? t(`${k}.pass`) : t(`${k}.issue`, { missing: friendlyList(f.missing, t) });
    case "noBlockTags":
      return ok ? t(`${k}.pass`) : t(`${k}.issue`, { tags: join(f.tags) });
    case "org":
      return ok ? t(`${k}.pass`, { type: String(f.type ?? "") }) : f.type ? t(`${k}.issuePartial`, { type: String(f.type), missing: friendlyList(f.missing, t) }) : t(`${k}.issue`);
    case "product":
      return ok ? t(`${k}.pass`) : t(`${k}.issue`, { url: String(f.url ?? ""), missing: friendlyList(f.missing, t) });
    case "content":
      return ok ? t(`${k}.pass`, { types: join(f.types) }) : t(`${k}.issue`, { types: join(f.types) ? ` (${join(f.types)})` : "" });
    case "sitemap":
      return ok ? t(`${k}.pass`) : f.found ? t(`${k}.issueDeclare`) : t(`${k}.issue`);
    case "robotsFile":
      return !f.found ? t(`${k}.missing`) : ok ? t(`${k}.pass`) : t(`${k}.issue`, { lines: join(f.typos) });
    default:
      return t(ok ? `${k}.pass` : `${k}.issue`);
  }
}

