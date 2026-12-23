import { chatMessages, type ChatLang } from "./chat-langs";
import type { Knowledge, Settings } from "./knowledge";

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

/**
 * The first line a visitor sees. The owner's own words come first (in their
 * language only), then an introduction when the assistant has a name, then
 * the greeting written from the website.
 */
export function greetingFor(o: { site: Knowledge | null; settings: Settings; business: string; lang: ChatLang; ownerLang: ChatLang }): string {
  const own = o.lang === o.ownerLang;
  const m = chatMessages(o.lang);
  if (own && o.settings.greeting) return o.settings.greeting;
  if (o.settings.name) return fill(m["tools.rcp.chat.namedGreeting"] ?? "", { assistant: o.settings.name, name: o.business });
  if (own && o.site?.greeting) return o.site.greeting;
  return fill(m["tools.rcp.chat.defaultGreeting"] ?? "", { name: o.business });
}
