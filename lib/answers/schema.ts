import { z } from "zod";
import { hostOf } from "./match";

// What a visitor sends, validated once for the form and the API. Client-safe.
// Messages are translation keys (tools.answers.v.*).

const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
const text = (min: number, max: number, key: string) =>
  z
    .string()
    .transform(clean)
    .pipe(z.string().min(min, key).max(max, key));

export const QUESTION_MIN = 8;
export const QUESTION_MAX = 200;
/** Questions in a full report. */
export const MAX_QUESTIONS_CLIENT = 10;

export const QuestionSchema = text(QUESTION_MIN, QUESTION_MAX, "question");

export const CheckInput = z.object({
  business: text(2, 120, "business"),
  website: z
    .string()
    .max(200, "website")
    .transform(clean)
    .refine((s) => !s || !!hostOf(s), "website")
    .optional()
    .transform((s) => (s ? s : null)),
  location: text(2, 80, "location"),
  category: text(2, 80, "category"),
  question: QuestionSchema,
});

export type CheckInputT = z.infer<typeof CheckInput>;

export const CheckoutInput = z.object({
  email: z.string().trim().toLowerCase().max(254, "email").email("email"),
  questions: z.array(QuestionSchema).min(1, "questions").max(MAX_QUESTIONS_CLIENT, "questions"),
});

/** The suggested customer questions (tools.answers.q.N), in order. */
export const TEMPLATE_COUNT = 10;
export const FREE_SUGGESTIONS = [1, 2, 3];
