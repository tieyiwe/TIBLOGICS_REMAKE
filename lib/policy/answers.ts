import { z } from "zod";

// The organisation's answers, validated once for the form and the API.
// Everything here is data about the organisation; it is never treated as
// instructions (lib/policy/generate.ts puts it in the prompt as JSON).

export const ORG_TYPES = ["business", "school", "ngo", "health", "public", "other"] as const;
export const SIZES = ["1-10", "11-50", "51-250", "250+"] as const;
export const TOOLS = ["chatgpt", "copilot", "gemini", "claude", "metaai", "image", "transcription", "other"] as const;
export const DATA_KINDS = ["personal", "health", "financial", "children", "confidential", "public"] as const;
export const PUBLIC_FACING = ["yes", "planned", "no"] as const;
export const DISCLOSURE = ["always", "matters", "internal"] as const;
export const KIT_LOCALES = ["en", "fr"] as const;

export type OrgType = (typeof ORG_TYPES)[number];
export type ToolId = (typeof TOOLS)[number];
export type DataKind = (typeof DATA_KINDS)[number];
export type KitLocale = (typeof KIT_LOCALES)[number];

/** Brand names stay as they are in every language; the rest are translated. */
export const TOOL_BRANDS: Partial<Record<ToolId, string>> = {
  chatgpt: "ChatGPT",
  copilot: "Microsoft Copilot",
  gemini: "Google Gemini",
  claude: "Claude",
  metaai: "Meta AI",
};

// One line of plain text: control characters (newlines included) removed.
const line = (min: number, max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim())
    .pipe(z.string().min(min).max(max));

const uniq = <T,>(a: T[]) => Array.from(new Set(a));

export const AnswersSchema = z.object({
  orgName: line(2, 120),
  orgType: z.enum(ORG_TYPES),
  size: z.enum(SIZES),
  region: line(2, 80),
  tools: z.array(z.enum(TOOLS)).max(TOOLS.length).transform(uniq),
  otherTool: line(0, 60).optional().default(""),
  data: z.array(z.enum(DATA_KINDS)).min(1).max(DATA_KINDS.length).transform(uniq),
  approver: line(2, 80),
  publicFacing: z.enum(PUBLIC_FACING),
  disclosure: z.enum(DISCLOSURE),
  locale: z.enum(KIT_LOCALES),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
});

export type Answers = z.infer<typeof AnswersSchema>;

/** The form's field for a validation issue, for a message in the visitor's language. */
export const FIELD_OF: Record<string, string> = {
  orgName: "orgName",
  orgType: "orgType",
  size: "size",
  region: "region",
  tools: "tools",
  otherTool: "otherTool",
  data: "data",
  approver: "approver",
  publicFacing: "publicFacing",
  disclosure: "disclosure",
  locale: "locale",
  email: "email",
};

/** Most sensitive first: the one the key data rule is about. */
export const SENSITIVITY: DataKind[] = ["children", "health", "personal", "financial", "confidential"];

export function mostSensitive(data: DataKind[]): DataKind | null {
  return SENSITIVITY.find((k) => data.includes(k)) ?? null;
}
