"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { decide } from "@/lib/admin/access-map";

export type TabItem = { label: ReactNode; count?: number | null; href?: string; id?: string };

/**
 * Underline tabs. Pass `href` items for route tabs, or `id` items plus
 * `onChange` for controlled tabs. `active` is the href or id of the current tab.
 * A route tab this person's role cannot open is left out (the proxy refuses it anyway).
 */
export function Tabs({
  items,
  active,
  onChange,
  className,
  ariaLabel = "Sections",
}: {
  items: TabItem[];
  active?: string;
  onChange?: (id: string) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const { data: session } = useSession();
  const viewer = {
    isAdmin: session?.user?.isAdmin ?? false,
    isOwner: session?.user?.isOwner ?? false,
    permissions: (session?.user?.permissions as string[] | undefined) ?? [],
  };
  const visible = items.filter((t) => !t.href?.startsWith("/admin_pro") || decide(viewer, "page", t.href.split(/[?#]/)[0], "GET").ok);
  return (
    <nav aria-label={ariaLabel} className={cn("-mb-px flex gap-1 overflow-x-auto", className)}>
      {visible.map((t) => {
        const key = t.href ?? t.id ?? String(t.label);
        const isActive = active === key;
        const cls = cn(
          "inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 font-dm text-[13.5px] font-semibold transition-colors duration-150",
          isActive
            ? "border-[var(--a-orange)] text-[var(--a-ink)]"
            : "border-transparent text-[var(--a-ink-3)] hover:border-[var(--a-border-strong)] hover:text-[var(--a-ink)]",
        );
        const count =
          t.count !== undefined && t.count !== null ? (
            <span
              className={cn(
                "rounded-full px-1.5 text-[11px] leading-[18px] tabular-nums",
                isActive ? "bg-[var(--a-orange-bg)] text-[var(--a-orange-text)]" : "bg-[var(--a-surface-2)] text-[var(--a-ink-3)]",
              )}
            >
              {t.count}
            </span>
          ) : null;
        return t.href ? (
          <Link key={key} href={t.href} className={cls} aria-current={isActive ? "page" : undefined}>
            {t.label}
            {count}
          </Link>
        ) : (
          <button
            key={key}
            type="button"
            className={cls}
            aria-pressed={isActive}
            onClick={() => t.id && onChange?.(t.id)}
          >
            {t.label}
            {count}
          </button>
        );
      })}
    </nav>
  );
}
