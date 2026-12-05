"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

// When an analytics view fails to load, say so inside admin (with the error
// reference for the server log) instead of a blank error page, and keep the
// other views reachable.

export default function AnalyticsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[admin/analytics]", error);
  }, [error]);
  return (
    <div className="mx-auto max-w-xl space-y-4 rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-[var(--a-surface)] p-6" role="alert" data-testid="analytics-error">
      <p className="flex items-center gap-2 font-syne text-lg font-bold text-[var(--a-ink)]">
        <AlertTriangle size={20} className="text-[var(--a-warn)]" aria-hidden /> This analytics view could not load
      </p>
      <p className="font-dm text-sm text-[var(--a-ink-2)]">
        Usually the database is missing a recent update: run <code className="rounded bg-[var(--a-surface-2)] px-1">npm run cron dbprep</code> (see the deploy steps), then try again. The other views below still work.
      </p>
      {error.digest && <p className="font-dm text-xs text-[var(--a-ink-3)]">Reference for the server log: {error.digest}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-xl bg-[var(--a-blue)] px-4 py-2 font-dm text-sm font-semibold text-white">
          <RefreshCw size={15} aria-hidden /> Try again
        </button>
        <Link href="/admin_pro/analytics/visitors" className="rounded-xl border border-[var(--a-border)] px-4 py-2 font-dm text-sm text-[var(--a-ink)]">Live visitors</Link>
        <Link href="/admin_pro/analytics/usage" className="rounded-xl border border-[var(--a-border)] px-4 py-2 font-dm text-sm text-[var(--a-ink)]">Clicks and pages</Link>
      </div>
    </div>
  );
}
