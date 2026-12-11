"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, RotateCcw } from "lucide-react";
import type { SopStep } from "@/lib/sops/types";

// The steps as a checklist. Ticks are kept in this browser only (a personal
// "where am I" aid); for client work, start a project so the team shares it.

const KEY = (k: string) => `tib.sop.${k}`;

export default function SopChecklist({ sopKey, steps }: { sopKey: string; steps: SopStep[] }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(KEY(sopKey)) ?? "{}"));
    } catch {
      /* fresh */
    }
  }, [sopKey]);
  const toggle = (id: string) =>
    setDone((d) => {
      const next = { ...d, [id]: !d[id] };
      try {
        localStorage.setItem(KEY(sopKey), JSON.stringify(next));
      } catch {}
      return next;
    });
  const total = steps.reduce((n, s) => n + s.checks.length, 0);
  const ticked = Object.values(done).filter(Boolean).length;

  return (
    <section className="rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-[var(--a-surface)] p-5" aria-labelledby="sop-steps">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="sop-steps" className="font-syne text-base font-bold text-[var(--a-ink)]">Steps</h2>
        <span className="flex items-center gap-3 font-dm text-[13px] text-[var(--a-ink-3)]" data-print="hide">
          <span data-testid="sop-progress">{ticked}/{total} done</span>
          {ticked > 0 && (
            <button type="button" onClick={() => { setDone({}); try { localStorage.removeItem(KEY(sopKey)); } catch {} }} className="inline-flex items-center gap-1 text-[var(--a-blue)] hover:underline">
              <RotateCcw size={13} aria-hidden /> Reset
            </button>
          )}
        </span>
      </div>
      <ol className="mt-3 space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-xl bg-[var(--a-surface-2)] p-4" data-testid="sop-step">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-dm text-[15px] font-bold text-[var(--a-ink)]">
                <span className="mr-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--a-blue)] text-[12px] text-white">{i + 1}</span>
                {s.title}
              </h3>
              {s.link && (
                <Link href={s.link.href} className="inline-flex items-center gap-1 font-dm text-[13px] font-semibold text-[var(--a-blue)] hover:underline" data-print="hide">
                  {s.link.label} <ArrowUpRight size={13} aria-hidden />
                </Link>
              )}
            </div>
            {s.detail && <p className="mt-1.5 font-dm text-[13.5px] leading-relaxed text-[var(--a-ink-2)]">{s.detail}</p>}
            <ul className="mt-2 space-y-1.5">
              {s.checks.map((c, j) => {
                const id = `${i}.${j}`;
                return (
                  <li key={id}>
                    <label className="flex cursor-pointer items-start gap-2.5 font-dm text-[13.5px] text-[var(--a-ink)]">
                      <input type="checkbox" checked={!!done[id]} onChange={() => toggle(id)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--a-blue)]" />
                      <span className={done[id] ? "text-[var(--a-ink-3)] line-through" : ""}>{c}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
