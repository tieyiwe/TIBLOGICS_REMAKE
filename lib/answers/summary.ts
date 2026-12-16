import { normalize } from "./match";
import { sourceKind } from "./sources";
import type { AnswerResult, AssistantId, Competitor, DomainCount } from "./types";

// Figures computed from the stored answers. Client-safe and deterministic.

export function visibilityOf(answers: AnswerResult[]): { named: number; checked: number } {
  const ok = answers.filter((a) => a.ok);
  return { named: ok.filter((a) => a.mentioned).length, checked: ok.length };
}

/** Share of voice: who is named most across all answers (the business itself excluded). */
export function competitorsOf(answers: AnswerResult[], limit = 15): Competitor[] {
  const by = new Map<string, Competitor & { assistantsSet: Set<AssistantId> }>();
  for (const a of answers) {
    if (!a.ok) continue;
    const inThis = new Set<string>();
    a.named.forEach((n, i) => {
      if (n.isYou) return;
      const key = normalize(n.name);
      if (!key || inThis.has(key)) return;
      inThis.add(key);
      const c = by.get(key) ?? { name: n.name, count: 0, assistants: [], bestPosition: null, assistantsSet: new Set<AssistantId>() };
      c.count++;
      c.assistantsSet.add(a.assistant);
      const pos = a.named.length > 1 ? i + 1 : null;
      if (pos && (c.bestPosition === null || pos < c.bestPosition)) c.bestPosition = pos;
      by.set(key, c);
    });
  }
  return [...by.values()]
    .map(({ assistantsSet, ...c }) => ({ ...c, assistants: [...assistantsSet] }))
    .sort((x, y) => y.count - x.count || (x.bestPosition ?? 99) - (y.bestPosition ?? 99) || x.name.localeCompare(y.name))
    .slice(0, limit);
}

/** The sites the assistants leaned on, most cited first. */
export function domainsOf(answers: AnswerResult[], ownDomain: string | null, limit = 12): DomainCount[] {
  const counts = new Map<string, number>();
  // A page on the domain, so google.com/maps reads as maps and not as Google.
  const sample = new Map<string, string>();
  for (const a of answers) {
    if (!a.ok) continue;
    for (const s of a.sources) if (!sample.has(s.domain) || s.url.includes("/maps")) sample.set(s.domain, s.url);
    const here = new Set<string>([...a.sources.map((s) => s.domain), ...a.citedDomains]);
    for (const d of here) counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([domain, count]) => ({
      domain,
      count,
      kind: sourceKind(sample.get(domain) ?? domain, !!ownDomain && (domain === ownDomain || domain.endsWith(`.${ownDomain}`))),
    }))
    .sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain))
    .slice(0, limit);
}
