// Shapes stored in AnswerCheck.results / summary / competitors, and the view
// the results page receives. Client-safe (no server imports).

export type AssistantId = "claude" | "chatgpt";
export type Tone = "positive" | "neutral" | "negative";
export type SourceKind = "you" | "reviews" | "maps" | "directory" | "social" | "other";

export interface Source {
  url: string;
  title: string | null;
  domain: string;
}

export interface NamedBusiness {
  name: string;
  url: string | null;
  isYou: boolean;
}

/** One question asked of one assistant, and our reading of the answer. */
export interface AnswerResult {
  q: number;
  assistant: AssistantId;
  ok: boolean;
  /** Why it could not be checked: the assistant failed, or our AI budget was reached. */
  error?: "failed" | "budget";
  text: string;
  sources: Source[];
  mentioned: boolean;
  position: number | null;
  named: NamedBusiness[];
  tone: Tone | null;
  citedDomains: string[];
}

export interface StoredResults {
  answers: AnswerResult[];
  /** The assistants this check covered. */
  assistants: AssistantId[];
}

export interface Competitor {
  name: string;
  count: number;
  assistants: AssistantId[];
  bestPosition: number | null;
}

export interface DomainCount {
  domain: string;
  count: number;
  kind: SourceKind;
}

export interface ActionItem {
  title: string;
  detail: string;
}

export interface StoredSummary {
  named: number;
  checked: number;
  domains: DomainCount[];
  /** Full report: the action plan written from the results (absent if it could not be written). */
  plan?: ActionItem[] | null;
  planIntro?: string | null;
  /** Draft full report: the price quoted at checkout, checked against the payment. */
  expectedCents?: number;
  /** A free check shown again from a recent identical one. */
  reused?: boolean;
}

export type CheckStatus = "draft" | "paid" | "queued" | "running" | "done" | "failed";

export interface CheckView {
  kind: "free" | "full";
  status: CheckStatus;
  business: string;
  website: string | null;
  location: string;
  category: string;
  questions: string[];
  assistants: AssistantId[];
  answers: AnswerResult[];
  visibility: { named: number; checked: number };
  competitors: Competitor[];
  domains: DomainCount[];
  plan: ActionItem[] | null;
  planIntro: string | null;
  progress: { done: number; total: number };
  /** "budget" = temporarily unavailable; "failed" = the check could not complete. */
  error: "budget" | "failed" | null;
  reused: boolean;
  createdAt: string;
  completedAt: string | null;
}

export const RUNNING: readonly CheckStatus[] = ["queued", "running", "paid"];
