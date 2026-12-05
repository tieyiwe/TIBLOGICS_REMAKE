"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BookCheck, Clock, FolderKanban, ListChecks, Search } from "lucide-react";

export type SopCard = { key: string; title: string; summary: string; area: string; duration: string; steps: number; project: boolean };
type Area = { key: string; label: string; description: string };

// The SOP library: grouped by area, with a search over titles and summaries.
export default function SopLibrary({ sops, areas }: { sops: SopCard[]; areas: Area[] }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? sops.filter((x) => `${x.title} ${x.summary}`.toLowerCase().includes(s)) : sops;
  }, [q, sops]);

  return (
    <div className="space-y-8">
      <label className="flex h-10 max-w-md items-center gap-2 rounded-[var(--a-radius-control)] border border-[var(--a-border)] bg-[var(--a-surface)] px-3">
        <Search size={15} className="text-[var(--a-ink-3)]" aria-hidden />
        <span className="sr-only">Search SOPs</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search SOPs" className="min-w-0 flex-1 bg-transparent font-dm text-sm text-[var(--a-ink)] outline-none" data-testid="sop-search" />
      </label>
      {areas.map((a) => {
        const list = shown.filter((s) => s.area === a.key);
        if (!list.length) return null;
        return (
          <section key={a.key} aria-labelledby={`sop-area-${a.key}`}>
            <h2 id={`sop-area-${a.key}`} className="font-syne text-lg font-bold text-[var(--a-ink)]">
              <Link href={`/admin_pro/sops/area/${a.key}`} className="hover:underline">{a.label}</Link>
            </h2>
            <p className="font-dm text-sm text-[var(--a-ink-3)]">{a.description}</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((s) => (
                <li key={s.key}>
                  <Link
                    href={`/admin_pro/sops/${s.key}`}
                    className="flex h-full flex-col rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-[var(--a-surface)] p-4 shadow-[var(--a-shadow-card)] transition-colors hover:border-[var(--a-blue)]"
                    data-testid="sop-card"
                  >
                    <span className="flex items-start gap-2 font-dm text-[15px] font-bold text-[var(--a-ink)]">
                      <BookCheck size={17} className="mt-0.5 shrink-0 text-[var(--a-orange)]" aria-hidden /> {s.title}
                    </span>
                    <span className="mt-1.5 flex-1 font-dm text-[13px] leading-relaxed text-[var(--a-ink-2)]">{s.summary}</span>
                    <span className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-dm text-[12px] text-[var(--a-ink-3)]">
                      <span className="inline-flex items-center gap-1"><ListChecks size={13} aria-hidden /> {s.steps} steps</span>
                      <span className="inline-flex items-center gap-1"><Clock size={13} aria-hidden /> {s.duration}</span>
                      {s.project && <span className="inline-flex items-center gap-1 text-[var(--a-blue)]"><FolderKanban size={13} aria-hidden /> Starts a project</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!shown.length && <p className="font-dm text-sm text-[var(--a-ink-3)]">No SOP matches &ldquo;{q}&rdquo;.</p>}
    </div>
  );
}
