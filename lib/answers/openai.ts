import { logAiUsage } from "@/lib/ai-usage";
import { assertAiBudget } from "@/lib/claude";
import { openAiModel } from "./config";
import { MAX_ANSWER_CHARS, type AssistantAnswer } from "./ask-claude";
import { domainOf, safeHttpUrl } from "./sources";
import type { Source } from "./types";

// Asks ChatGPT the customer's question through the OpenAI Responses API, with
// its web search tool, as plain fetch (no SDK). Only when OPENAI_API_KEY is
// set. The question goes as-is; nothing names the business being checked.
//
// The response is read defensively: `output_text` when present (the REST API
// does not always send this SDK convenience field), else the `output_text`
// content items of every `message` output item. Sources are their
// `url_citation` annotations.

const TIMEOUT_MS = 60_000;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

export function parseOpenAiResponse(data: unknown): AssistantAnswer & { searches: number; inputTokens: number; outputTokens: number } {
  const d = isObj(data) ? data : {};
  const output = Array.isArray(d.output) ? (d.output as unknown[]) : [];
  const parts: string[] = [];
  const sources = new Map<string, Source>();
  let searches = 0;
  for (const item of output) {
    if (!isObj(item)) continue;
    if (item.type === "web_search_call") searches++;
    if (item.type !== "message" || !Array.isArray(item.content)) continue;
    for (const c of item.content as unknown[]) {
      if (!isObj(c) || c.type !== "output_text") continue;
      if (typeof c.text === "string") parts.push(c.text);
      if (Array.isArray(c.annotations)) {
        for (const a of c.annotations as unknown[]) {
          if (!isObj(a) || a.type !== "url_citation") continue;
          const url = safeHttpUrl(a.url);
          const domain = url ? domainOf(url) : null;
          if (url && domain && !sources.has(url)) sources.set(url, { url, title: typeof a.title === "string" ? a.title.slice(0, 200) : null, domain });
        }
      }
    }
  }
  const text = (typeof d.output_text === "string" && d.output_text.trim() ? d.output_text : parts.join("\n")).trim();
  const usage = isObj(d.usage) ? d.usage : {};
  return {
    text: text.slice(0, MAX_ANSWER_CHARS),
    sources: [...sources.values()].slice(0, 10),
    searches,
    inputTokens: Number(usage.input_tokens) || 0,
    outputTokens: Number(usage.output_tokens) || 0,
  };
}

export async function askChatGpt(question: string, ref: string, paid = false): Promise<AssistantAnswer> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  // The same platform spending caps as the Claude side.
  await assertAiBudget(paid ? "answers-ask-paid" : "answers-ask");
  const model = openAiModel();
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, tools: [{ type: "web_search" }], input: question }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = isObj(data) && isObj(data.error) && typeof data.error.message === "string" ? data.error.message : `HTTP ${res.status}`;
    throw new Error(`OpenAI: ${msg.slice(0, 200)}`);
  }
  const out = parseOpenAiResponse(data);
  logAiUsage({
    task: paid ? "answers-ask-paid" : "answers-ask",
    model: isObj(data) && typeof data.model === "string" ? data.model : model,
    inputTokens: out.inputTokens,
    outputTokens: out.outputTokens,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    // Web searches: about 1 cent each.
    extraCents: out.searches,
    stopReason: isObj(data) && typeof data.status === "string" ? data.status : null,
    ref,
  });
  if (!out.text) throw new Error("OpenAI returned no answer");
  return { text: out.text, sources: out.sources };
}
