"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FolderKanban, Loader2, Printer, X } from "lucide-react";

// Print (or save as PDF) and "Start a client project from this SOP": a
// Command Center project with the steps as dated tasks and checks as subtasks.

export default function SopActions({ sopKey, title, canProject, hasProject }: { sopKey: string; title: string; canProject: boolean; hasProject: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [client, setClient] = useState("");
  const [start, setStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const btn = "inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 font-dm text-sm font-semibold";

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const name = client.trim() ? `${title} · ${client.trim()}` : title;
      const r = await fetch("/api/admin/pm/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.slice(0, 120), templateKey: `sop_${sopKey}`.slice(0, 40), clientName: client.trim() || null, startKey: start }),
      });
      const data = (await r.json().catch(() => ({}))) as { project?: { id: string }; id?: string; error?: string };
      if (!r.ok) throw new Error(data.error || "Could not create the project");
      const id = data.project?.id ?? data.id;
      router.push(id ? `/admin_pro/command-center/projects/${id}` : "/admin_pro/command-center");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the project");
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {canProject && (
          <button type="button" onClick={() => setOpen(true)} className={`${btn} bg-[var(--a-blue)] text-white`} data-testid="sop-start-project">
            <FolderKanban size={16} aria-hidden /> Start a client project
          </button>
        )}
        <button type="button" onClick={() => window.print()} className={`${btn} border border-[var(--a-border)] bg-[var(--a-surface)] text-[var(--a-ink)]`} data-testid="sop-print">
          <Printer size={16} aria-hidden /> Print or save as PDF
        </button>
      </div>
      {hasProject && !canProject && <p className="mt-2 font-dm text-xs text-[var(--a-ink-3)]">Starting a project from this SOP needs Command Center access.</p>}
      {open && (
        <form onSubmit={create} className="mt-3 rounded-[var(--a-radius-card)] border border-[var(--a-blue)] bg-[var(--a-surface)] p-4" data-testid="sop-project-form">
          <div className="flex items-center justify-between">
            <p className="font-dm text-sm font-bold text-[var(--a-ink)]">New project from this SOP</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded p-1 text-[var(--a-ink-3)] hover:bg-[var(--a-surface-2)]"><X size={16} aria-hidden /></button>
          </div>
          <p className="mt-1 font-dm text-xs text-[var(--a-ink-3)]">Each step becomes a task due on its day; its checks become subtasks. You can edit everything after.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block font-dm text-xs font-semibold text-[var(--a-ink-3)]">
              Client
              <input name="client" value={client} onChange={(e) => setClient(e.target.value)} maxLength={80} placeholder="Client or company name" className="mt-1 w-full rounded-lg border border-[var(--a-border)] bg-[var(--a-surface)] px-3 py-2 text-sm text-[var(--a-ink)]" />
            </label>
            <label className="block font-dm text-xs font-semibold text-[var(--a-ink-3)]">
              Start date
              <input name="start" type="date" required value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 w-full rounded-lg border border-[var(--a-border)] bg-[var(--a-surface)] px-3 py-2 text-sm text-[var(--a-ink)]" />
            </label>
          </div>
          {error && <p role="alert" className="mt-2 font-dm text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={busy} className={`${btn} mt-3 bg-[var(--a-blue)] text-white disabled:opacity-60`} data-testid="sop-project-create">
            {busy && <Loader2 size={15} className="animate-spin" aria-hidden />} Create project
          </button>
        </form>
      )}
    </div>
  );
}
