// What a link to /book or /contact is about (?topic= or ?from=), so the form
// starts with it and the owner knows what the person came from.
const TOPICS: Record<string, { en: string; fr: string }> = {
  "ai-visibility": { en: "AI visibility", fr: "Visibilité dans les IA" },
  "ai-agent-readiness": { en: "AI agent readiness", fr: "Site prêt pour les agents IA" },
  receptionist: { en: "AI Receptionist", fr: "Réceptionniste IA" },
  "security-report": { en: "My security report", fr: "Mon rapport de sécurité" },
  calculator: { en: "My savings calculator plan", fr: "Mon plan du calculateur d’économies" },
};

/** The topic named by a query string, in the page's language, or "". */
export function linkTopic(search: string, locale: string): string {
  const q = new URLSearchParams(search);
  const key = q.get("topic") ?? q.get("from") ?? "";
  return Object.hasOwn(TOPICS, key) ? TOPICS[key][locale === "fr" ? "fr" : "en"] : "";
}
