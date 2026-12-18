// Deterministic reading of an answer: is the business named, and where. Run
// alongside the model's reading so a mention is never missed. Client-safe.

const SUFFIXES = new Set([
  "inc", "llc", "ltd", "limited", "corp", "co", "company", "plc", "gmbh", "sarl", "sas", "sa", "srl", "pllc", "pc", "lp", "llp", "the", "le", "la", "les",
]);

/** Lowercase, accents and punctuation removed, "&" read as "and". */
export function normalize(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The name's words without company-form words ("Smile Dental LLC" -> "smile dental"). */
function coreName(name: string): string {
  const words = normalize(name).split(" ").filter(Boolean);
  const core = words.filter((w) => !SUFFIXES.has(w));
  return (core.length ? core : words).join(" ");
}

/** "https://www.Example.com/x" -> "example.com"; null if it is not a host. */
export function hostOf(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`);
    const h = u.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) ? h : null;
  } catch {
    return null;
  }
}

/** The registrable-ish label of a host: "shop.brightsmile.co.uk" -> "brightsmile". */
function mainLabel(host: string): string {
  const parts = host.split(".");
  const second = new Set(["co", "com", "org", "net", "gov", "ac", "edu"]);
  if (parts.length >= 3 && second.has(parts[parts.length - 2]) && parts[parts.length - 1].length === 2) return parts[parts.length - 3];
  return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
}

export interface Matcher {
  /** True when `text` names the business (by name or by its website). */
  inText(text: string): boolean;
  /** True when a URL is on the business's own website. */
  isOwnUrl(url: string | null | undefined): boolean;
  /** True when a business name the assistant gave is this business. */
  isSameName(name: string, url?: string | null): boolean;
}

export function matcherFor(business: string, website: string | null | undefined): Matcher {
  const name = coreName(business);
  const squashed = name.replace(/ /g, "");
  const host = hostOf(website);
  const label = host ? mainLabel(host) : null;

  const phrase = (text: string) => {
    if (name.length < 2) return false;
    return ` ${normalize(text)} `.includes(` ${name} `);
  };
  const squash = (text: string) => squashed.length >= 6 && normalize(text).replace(/ /g, "").includes(squashed);
  const domain = (text: string) => {
    if (!host) return false;
    const low = text.toLowerCase();
    if (low.includes(host)) return true;
    return !!label && label.length >= 5 && normalize(text).replace(/ /g, "").includes(label);
  };
  const isOwnUrl = (url: string | null | undefined) => {
    const h = hostOf(url);
    return !!h && !!host && (h === host || h.endsWith(`.${host}`));
  };

  return {
    inText: (text) => phrase(text) || squash(text) || domain(text),
    isOwnUrl,
    isSameName: (n, url) => {
      if (isOwnUrl(url)) return true;
      const other = coreName(n);
      if (!other || !name) return false;
      if (other === name) return true;
      const a = other.replace(/ /g, "");
      // One contains the other ("Bright Smile" / "Bright Smile Family Dental"), on long enough names.
      if (Math.min(a.length, squashed.length) >= 6 && (a.includes(squashed) || squashed.includes(a))) return true;
      return !!label && label.length >= 5 && a.includes(label);
    },
  };
}

/**
 * Where the business sits in the answer's first list (1-based), or null when
 * the answer has no list or the business is not in one. List items are
 * numbered lines, bullets or markdown headings.
 */
export function listPosition(text: string, m: Matcher): number | null {
  const lines = text.split(/\r?\n/);
  let n = 0;
  let inList = false;
  for (const line of lines) {
    const item = /^\s*(?:\d{1,2}[.)]|[-*•]|#{2,4})\s+(.+)/.exec(line);
    if (item) {
      inList = true;
      n++;
      if (m.inText(item[1])) return n;
    } else if (inList && line.trim() && !/^\s{2,}/.test(line) && n >= 2) {
      // A paragraph after a list: only the first list counts.
      break;
    }
  }
  return null;
}
