import { sanitizeArticleHtml } from "@/lib/ai-html";

// Clean-up for article HTML before it is stored or rendered: staff-written
// posts (the blog editor), model-translated articles and the public article
// page. It used to be a denylist; a crafted attribute or a nested tag could
// slip past it, so it is now the allowlist rebuild in lib/ai-html.ts: only
// ordinary article markup survives (headings, paragraphs, lists, links, quotes,
// figures, https images, tables), with no event handlers, styles or scripts.
export function sanitizeTranslatedHtml(html: string): string {
  return sanitizeArticleHtml(html);
}
