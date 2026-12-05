"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { PROJECT_STATUSES } from "@/lib/admin/command-center/constants";

// One tap to change a project's status wherever the project shows: the
// project page header, portfolio cards, table and board. A native select
// styled as the status pill: it opens the phone's own picker, works with the
// keyboard, and is never clipped by a scrolling table or board.

const TONE: Record<string, string> = {
  neutral: "bg-[var(--a-surface-2)] text-[var(--a-ink-2)] ring-[var(--a-border)]",
  success: "bg-[var(--a-success-bg)] text-[var(--a-success)] ring-[#c8ead6]",
  warn: "bg-[var(--a-warn-bg)] text-[var(--a-warn)] ring-[#f7dcb5]",
  info: "bg-[var(--a-info-bg)] text-[var(--a-info)] ring-[#d3def3]",
  danger: "bg-[var(--a-danger-bg)] text-[var(--a-danger)] ring-[#f6cccc]",
  orange: "bg-[var(--a-orange-bg)] text-[var(--a-orange-text)] ring-[#f9d6b8]",
};

export function StatusMenu({
  name,
  status,
  onChange,
  className,
}: {
  name: string;
  status: string;
  onChange: (status: string) => void;
  className?: string;
}) {
  const st = PROJECT_STATUSES.find((s) => s.value === status) ?? PROJECT_STATUSES[0];
  return (
    <span className={cn("relative z-[1] inline-flex shrink-0", className)}>
      <select
        value={status}
        onChange={(e) => e.target.value !== status && onChange(e.target.value)}
        aria-label={`Status of ${name}`}
        title="Change status"
        data-testid="status-menu"
        className={cn(
          "cursor-pointer appearance-none rounded-full py-0.5 pl-2 pr-6 font-dm text-[12px] font-semibold leading-5 ring-1 ring-inset hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--a-blue)]",
          TONE[st.tone] ?? TONE.neutral,
        )}
      >
        {PROJECT_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <ChevronDown size={12} aria-hidden className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 opacity-70" />
    </span>
  );
}
