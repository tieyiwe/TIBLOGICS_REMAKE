import type Anthropic from "@anthropic-ai/sdk";
import { runClaude } from "@/lib/claude";
import { safeHttpUrl, domainOf } from "./sources";
import type { Source } from "./types";

// Asks Claude the customer's question the way a member of the public would,
// with web search. The prompt never names the business being checked, so the
// answer is not steered towards it.

const SYSTEM = `You are a helpful AI assistant talking with a member of the public. They are looking for a local business and want a useful, honest recommendation.

Answer the way you normally would for any person asking: search the web when it helps, name specific businesses where you can, and say briefly why you suggest each one. Keep it to a short answer a person can act on. Reply in the language the question is written in.`;

const MAX_RESUMES = 2;
export const MAX_ANSWER_CHARS = 6000;

export interface AssistantAnswer {
  text: string;
  sources: Source[];
}

type Block = { type: string; [k: string]: unknown };

function pushSource(out: Map<string, Source>, url: unknown, title: unknown) {
  const safe = safeHttpUrl(url);
  if (!safe || out.has(safe)) return;
  const domain = domainOf(safe);
  if (!domain) return;
  out.set(safe, { url: safe, title: typeof title === "string" ? title.slice(0, 200) : null, domain });
}

/** Cited pages first (what the answer relied on); search results only if nothing was cited. */
export function sourcesFrom(blocks: Block[]): Source[] {
  const cited = new Map<string, Source>();
  const searched = new Map<string, Source>();
  for (const b of blocks) {
    if (b.type === "text" && Array.isArray(b.citations)) {
      for (const c of b.citations as Array<Record<string, unknown>>) pushSource(cited, c?.url, c?.title);
    } else if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
      for (const r of b.content as Array<Record<string, unknown>>) {
        if (r?.type === "web_search_result") pushSource(searched, r.url, r.title);
      }
    }
  }
  const list = cited.size ? [...cited.values()] : [...searched.values()].slice(0, 6);
  return list.slice(0, 10);
}

export async function askClaude(question: string, location: string, ref: string, paid = false): Promise<AssistantAnswer> {
  const userMessage: Anthropic.Messages.MessageParam = { role: "user", content: question };
  const tools = [
    {
      type: "web_search_20260318",
      name: "web_search",
      max_uses: 3,
      user_location: { type: "approximate", city: location.trim().slice(0, 60) },
    },
  ];

  const all: Block[] = [];
  let assistantSoFar: Block[] = [];
  for (let turn = 0; turn <= MAX_RESUMES; turn++) {
    const messages: Anthropic.Messages.MessageParam[] = assistantSoFar.length
      ? [userMessage, { role: "assistant", content: assistantSoFar as unknown as Anthropic.Messages.ContentBlockParam[] }]
      : [userMessage];
    const { stopReason, message } = await runClaude(paid ? "answers-ask-paid" : "answers-ask", { system: SYSTEM, messages, tools, meta: { ref } });
    const blocks = message.content as unknown as Block[];
    all.push(...blocks);
    if (stopReason !== "pause_turn") break;
    // Resume a paused server-tool turn: the assistant content goes back unchanged.
    assistantSoFar = [...assistantSoFar, ...blocks];
  }

  const text = all
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string)
    .join("")
    .trim();
  if (!text) throw new Error("Claude returned no answer");
  return { text: text.slice(0, MAX_ANSWER_CHARS), sources: sourcesFrom(all) };
}
