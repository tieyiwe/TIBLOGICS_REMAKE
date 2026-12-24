import { z } from "zod";

// The shape of the written kit (stored in "AiPolicy".document, .quiz, .guide)
// and of the free preview (.preview). Shared by the generator, the kit page
// and the admin view. Everything in here is shown as React text, never HTML.

export const SECTION_IDS = [
  "purpose", "definitions", "tools", "data", "uses", "review", "public", "disclosure",
  "law", "security", "incidents", "training", "roles", "cycle", "signoff",
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

const s = (max: number) => z.string().trim().min(1).max(max);
const list = (max: number, each: number) => z.array(s(each)).max(max).default([]);

export const SectionSchema = z.object({
  id: z.enum(SECTION_IDS),
  heading: s(160),
  paragraphs: list(10, 2000),
  bullets: list(20, 600),
});

export const DocumentSchema = z.object({
  title: s(200),
  intro: s(2000),
  sections: z
    .array(SectionSchema)
    .min(12)
    .max(20)
    // One of each, in the canonical order, whatever order the model used.
    .transform((all) => {
      const seen = new Set<string>();
      return all
        .filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)))
        .sort((a, b) => SECTION_IDS.indexOf(a.id) - SECTION_IDS.indexOf(b.id));
    }),
  dataTable: z.object({
    never: z.array(s(400)).min(1).max(12),
    care: z.array(s(400)).min(1).max(12),
    fine: z.array(s(400)).min(1).max(12),
  }),
  laws: z.array(z.object({ name: s(160), note: s(600) })).max(8).default([]),
  disclaimer: s(1000),
  signOff: z.object({ statement: s(1200) }),
});

export const QuizItemSchema = z
  .object({
    question: s(500),
    options: z.array(s(300)).min(3).max(4),
    correct: z.coerce.number().int().min(0).max(3),
    explanation: s(600),
  })
  .refine((q) => q.correct < q.options.length, { message: "correct option out of range" });

export const QuizSchema = z.array(QuizItemSchema).min(10).max(12).transform((q) => q.slice(0, 10));

export const GuideSchema = z.object({
  title: s(160),
  intro: s(600),
  do: z.array(s(300)).min(4).max(8),
  dont: z.array(s(300)).min(4).max(8),
  contact: s(400),
});

export const KitSchema = z.object({ document: DocumentSchema, quiz: QuizSchema, guide: GuideSchema });

export type PolicyDocument = z.infer<typeof DocumentSchema>;
export type PolicySection = z.infer<typeof SectionSchema>;
export type QuizItem = z.infer<typeof QuizItemSchema>;
export type StaffGuide = z.infer<typeof GuideSchema>;

/** The free preview, computed in code from the answers (lib/policy/preview.ts). */
export interface PolicyPreview {
  toc: string[];
  rules: string[];
  guide: { do: string[]; dont: string[] };
}
