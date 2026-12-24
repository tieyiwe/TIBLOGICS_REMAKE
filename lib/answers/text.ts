// An assistant's answer as plain text for the page: markdown marks and any
// HTML tags removed. Rendered as a React text node, never as HTML. Client-safe.

export function plainText(s: string): string {
  return s
    .replace(/<[^>]{0,200}>/g, "")
    .replace(/\[([^\]]{1,200})\]\((https?:[^)\s]{1,500})\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Fill a question template: "Who is the best {category} in {location}?" */
export function fillTemplate(template: string, category: string, location: string): string {
  return template.replace(/\{category\}/g, category.trim() || "…").replace(/\{location\}/g, location.trim() || "…");
}
