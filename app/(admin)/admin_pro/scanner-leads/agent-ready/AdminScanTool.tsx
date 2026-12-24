"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Download, ExternalLink, FileText, Loader2, RefreshCw } from "lucide-react";

// Scan a client's site from admin and get the full fix kit to implement for
// them. A check of the same site from the last 7 days (a customer's or the
// team's) is reused, so nothing is scanned twice; "Get a fresh scan" checks
// the site again now. The scan itself uses no AI model.

type Result = { token: string; host: string; score: number; verdict: string; reused: boolean; scannedAt: string };

const FILES: Array<{ name: string; label: string }> = [
  { name: "robots.txt", label: "robots.txt (recommended)" },
  { name: "robots-no-training.txt", label: "robots.txt (no AI training)" },
  { name: "llms.txt", label: "llms.txt" },
  { name: "schema.html", label: "Structured data" },
];
const VERDICT: Record<string, { label: string; color: string }> = {
  ready: { label: "Ready", color: "#16a34a" },
  partial: { label: "Partly ready", color: "#C77700" },
  notReady: { label: "Not ready", color: "#C62828" },
};

export default function AdminScanTool() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<"scan" | "fresh" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);

  async function run(fresh: boolean) {
    const target = fresh && res ? res.host : url.trim();
    if (!target) return;
    setBusy(fresh ? "fresh" : "scan");
    setError(null);
    try {
      const r = await fetch("/api/admin/scanner-leads/agent-ready", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "scan", url: target, fresh }),
      });
      const data = (await r.json().catch(() => ({}))) as Result & { error?: string };
      if (!r.ok) throw new Error(data.error || "The scan did not finish");
      setRes(data);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The scan did not finish");
    } finally {
      setBusy(null);
    }
  }

  const when = res ? new Date(res.scannedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
  const v = res ? VERDICT[res.verdict] ?? { label: res.verdict, color: "#0D1B2A" } : null;
  const btn = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 font-dm text-sm font-semibold disabled:opacity-60";

  return (
    <section className="rounded-2xl border border-[var(--a-border)] bg-[var(--a-surface)] p-5" data-testid="admin-agent-scan">
      <h2 className="flex items-center gap-2 font-syne text-lg font-bold text-[var(--a-ink)]">
        <Bot size={18} aria-hidden /> Scan a site for a client
      </h2>
      <p className="mt-1 font-dm text-sm text-[var(--a-ink-3)]">
        Get the full fix kit (fix guide PDF and files) to implement for a client. If the site was checked in the last 7 days, that result is reused.
      </p>
      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void run(false);
        }}
      >
        <label className="sr-only" htmlFor="admin-agent-url">Website address</label>
        <input
          id="admin-agent-url"
          name="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="clientsite.com"
          inputMode="url"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-xl border border-[var(--a-border)] bg-[var(--a-surface)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)]"
        />
        <button type="submit" disabled={!!busy || !url.trim()} className={`${btn} bg-[var(--a-blue)] text-white`} data-testid="admin-agent-scan-go">
          {busy === "scan" ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Bot size={15} aria-hidden />} Scan
        </button>
      </form>
      {error && <p role="alert" className="mt-3 font-dm text-sm text-red-600">{error}</p>}

      {res && v && (
        <div className="mt-5 rounded-xl border border-[var(--a-border)] bg-[var(--a-surface-2)] p-4" data-testid="admin-agent-result">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 bg-white font-syne text-xl font-extrabold" style={{ borderColor: v.color, color: v.color }}>
              {res.score}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-dm text-base font-bold text-[var(--a-ink)]">{res.host}</p>
              <p className="font-dm text-sm font-semibold" style={{ color: v.color }}>{v.label}</p>
              <p className="mt-0.5 font-dm text-xs text-[var(--a-ink-3)]" data-testid="admin-agent-source">
                {res.reused ? `Reused the check from ${when}: no new scan.` : `Fresh scan, ${when}.`}
              </p>
            </div>
            <button type="button" onClick={() => void run(true)} disabled={!!busy} className={`${btn} border border-[var(--a-border)] bg-[var(--a-surface)] text-[var(--a-ink)]`} data-testid="admin-agent-fresh">
              {busy === "fresh" ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <RefreshCw size={15} aria-hidden />} Get a fresh scan
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`/api/tools/agent-ready/${res.token}/pdf`} className={`${btn} bg-[var(--a-orange)] text-white`} data-testid="admin-agent-pdf">
              <FileText size={15} aria-hidden /> Download fix guide (PDF)
            </a>
            <a href={`/tools/ai-agent-ready/r/${res.token}`} target="_blank" rel="noopener" className={`${btn} border border-[var(--a-border)] bg-[var(--a-surface)] text-[var(--a-ink)]`}>
              <ExternalLink size={15} aria-hidden /> Open the full kit
            </a>
          </div>
          <p className="mt-4 font-dm text-xs font-semibold uppercase tracking-wide text-[var(--a-ink-3)]">Files to upload</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {FILES.map((f) => (
              <li key={f.name}>
                <a href={`/api/tools/agent-ready/${res.token}/file/${f.name}?download=1`} className="flex items-center gap-2 rounded-lg border border-[var(--a-border)] bg-[var(--a-surface)] px-3 py-2 font-dm text-sm text-[var(--a-ink)] hover:bg-[var(--a-surface-2)]" data-testid="admin-agent-file">
                  <Download size={14} aria-hidden /> {f.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
