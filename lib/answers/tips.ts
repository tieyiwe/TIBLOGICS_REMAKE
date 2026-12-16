import type { Competitor, DomainCount } from "./types";

// "What to do": deterministic tips from the results, as translation keys so
// the page shows them in the reader's language. Client-safe.

export interface Tip {
  id: string;
  /** tools.answers.tip.<id>.t / .b */
  vars?: Record<string, string | number>;
  href?: string;
  /** tools.answers.tip.<id>.cta when there is a link. */
  cta?: boolean;
}

export function tipsFor(o: {
  visibility: { named: number; checked: number };
  competitors: Competitor[];
  domains: DomainCount[];
  website: string | null;
}): Tip[] {
  const tips: Tip[] = [];
  const { named, checked } = o.visibility;

  const listings = o.domains.filter((d) => d.kind === "reviews" || d.kind === "directory" || d.kind === "maps").slice(0, 4);
  if (listings.length) tips.push({ id: "listings", vars: { sites: listings.map((d) => d.domain).join(", ") } });
  else tips.push({ id: "listingsGeneric" });

  const top = o.competitors[0];
  if (top && checked > 0 && named < checked) tips.push({ id: "competitor", vars: { name: top.name, count: top.count, total: checked } });

  const ownCited = o.domains.some((d) => d.kind === "you");
  if (!o.website) tips.push({ id: "noSite", href: "/tools/ai-agent-ready", cta: true });
  else if (!ownCited) tips.push({ id: "readable", href: "/tools/ai-agent-ready", cta: true });
  else tips.push({ id: "siteCited", href: "/tools/ai-agent-ready", cta: true });

  if (o.domains.some((d) => d.kind === "social")) tips.push({ id: "social" });

  tips.push({ id: "service", href: "/ai-visibility", cta: true });
  tips.push({ id: "book", href: "/book", cta: true });
  return tips;
}
