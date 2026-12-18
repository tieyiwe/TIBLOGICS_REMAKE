"use client";
import { useState } from "react";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import type { QuizItem } from "@/lib/policy/kit";

// The staff quiz: pick an answer, see right or wrong and the explanation.
// Labels come from the server in the kit's language. Prints as questions
// with their options, followed by an answer key.

export interface QuizLabels {
  q: string; // "Question {n}"
  right: string;
  wrong: string;
  score: string; // "{n} of {total} correct"
  reset: string;
  key: string;
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const LETTERS = ["A", "B", "C", "D"];

export default function PolicyQuiz({ items, labels }: { items: QuizItem[]; labels: QuizLabels }) {
  const [picked, setPicked] = useState<Array<number | null>>(() => items.map(() => null));
  const answered = picked.filter((p) => p !== null).length;
  const score = picked.reduce<number>((n, p, i) => n + (p !== null && p === items[i].correct ? 1 : 0), 0);

  return (
    <div>
      <ol className="space-y-4">
        {items.map((item, i) => {
          const choice = picked[i];
          const done = choice !== null;
          return (
            <li key={i} className="rounded-2xl border border-[#D2DCE8] bg-white p-5 break-inside-avoid print:rounded-none print:border-0 print:border-b print:p-0 print:pb-4">
              <p className="font-dm text-xs font-semibold uppercase tracking-wider text-[#7A8FA6]">{fill(labels.q, { n: i + 1 })}</p>
              <p className="font-dm font-semibold text-[#0D1B2A] mt-1 break-words">{item.question}</p>
              <div role="group" aria-label={fill(labels.q, { n: i + 1 })} className="mt-3 grid gap-2">
                {item.options.map((opt, j) => {
                  const isRight = j === item.correct;
                  const isPicked = choice === j;
                  const tone = !done
                    ? "border-[#D2DCE8] hover:border-[#2251A3] hover:bg-[#F4F7FB]"
                    : isRight
                      ? "border-green-500 bg-green-50 text-green-900"
                      : isPicked
                        ? "border-red-400 bg-red-50 text-red-900"
                        : "border-[#E6EBF1] text-[#7A8FA6]";
                  return (
                    <button
                      key={j}
                      type="button"
                      disabled={done}
                      aria-pressed={isPicked}
                      onClick={() => setPicked((p) => p.map((x, k) => (k === i ? j : x)))}
                      className={`flex min-h-[44px] items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left font-dm text-sm transition-colors disabled:cursor-default print:border-[#D2DCE8] print:bg-transparent print:text-[#0D1B2A] ${tone}`}
                    >
                      <span className="font-bold shrink-0">{LETTERS[j]}.</span>
                      <span className="min-w-0 break-words">{opt}</span>
                      {done && isRight && <CheckCircle2 size={16} className="ml-auto shrink-0 mt-0.5 text-green-700 print:hidden" aria-hidden />}
                      {done && isPicked && !isRight && <XCircle size={16} className="ml-auto shrink-0 mt-0.5 text-red-600 print:hidden" aria-hidden />}
                    </button>
                  );
                })}
              </div>
              {done && (
                <p role="status" className={`mt-3 font-dm text-sm print:hidden ${choice === item.correct ? "text-green-800" : "text-red-800"}`}>
                  <strong>{choice === item.correct ? labels.right : labels.wrong}</strong> <span className="text-[#3A4A5C]">{item.explanation}</span>
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3 print:hidden">
        {answered > 0 && <p className="font-dm text-sm font-semibold text-[#0D1B2A]" aria-live="polite">{fill(labels.score, { n: score, total: items.length })}</p>}
        {answered > 0 && (
          <button type="button" onClick={() => setPicked(items.map(() => null))} className="inline-flex items-center gap-1.5 font-dm text-sm text-[#2251A3] hover:underline min-h-[44px]">
            <RotateCcw size={14} aria-hidden /> {labels.reset}
          </button>
        )}
      </div>

      {/* Printed only: the answer key, for whoever runs the session. */}
      <div className="hidden print:block mt-6 break-inside-avoid">
        <p className="font-syne font-bold text-[#0D1B2A]">{labels.key}</p>
        <ol className="mt-2 space-y-1 font-dm text-sm text-[#3A4A5C]">
          {items.map((item, i) => (
            <li key={i}>
              {i + 1}. {LETTERS[item.correct]} · {item.explanation}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
