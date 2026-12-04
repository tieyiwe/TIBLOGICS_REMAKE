"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

// Prices (in dollars here, cents on the server), the free first scan and the
// reuse window. 0 takes an option off sale. Takes effect at once.

type S = { reportCents: number; kitCents: number; scanCents: number; reuseHours: number; freeFirstScan: boolean; helpEmail: string; helpPhone: string };
const input = "w-full rounded-lg border border-[var(--a-border)] bg-[var(--a-surface)] px-3 py-2 font-dm text-sm text-[var(--a-ink)]";

export default function AgentSettingsForm({ initial }: { initial: S }) {
  const router = useRouter();
  const [f, setF] = useState({
    report: String(initial.reportCents / 100),
    kit: String(initial.kitCents / 100),
    scan: String(initial.scanCents / 100),
    reuse: String(initial.reuseHours),
    free: initial.freeFirstScan,
    email: initial.helpEmail,
    phone: initial.helpPhone,
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const cents = (v: string) => Math.round(Number(v) * 100);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/scanner-leads/agent-ready", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "settings",
          settings: { reportCents: cents(f.report), kitCents: cents(f.kit), scanCents: cents(f.scan), reuseHours: Math.round(Number(f.reuse)), freeFirstScan: f.free, helpEmail: f.email.trim(), helpPhone: f.phone.trim() },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not save");
      setMsg({ ok: true, text: "Saved. The site uses the new values now." });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? `${err.message} (prices: 0, or at least $1)` : "Could not save" });
    } finally {
      setBusy(false);
    }
  }

  const field = (label: string, key: "report" | "kit" | "scan" | "reuse", hint: string, unit: string) => (
    <label className="block font-dm text-xs font-semibold text-[var(--a-ink-3)]">
      {label}
      <div className="mt-1 flex items-center gap-1.5">
        {unit === "$" && <span className="text-sm text-[var(--a-ink-3)]">$</span>}
        <input name={key} type="number" min={0} step={unit === "$" ? 0.01 : 1} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} className={input} />
        {unit === "h" && <span className="whitespace-nowrap text-sm text-[var(--a-ink-3)]">h</span>}
      </div>
      <span className="mt-1 block font-normal">{hint}</span>
    </label>
  );

  return (
    <form onSubmit={save} className="rounded-2xl border border-[var(--a-border)] bg-[var(--a-surface)] p-5" data-testid="agent-settings">
      <h2 className="font-syne text-lg font-bold text-[var(--a-ink)]">Prices and rules</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {field("Full report", "report", "0 = not on sale", "$")}
        {field("Fix kit", "kit", "After the report: the difference", "$")}
        {field("New scan of the same site", "scan", "0 = every scan free", "$")}
        {field("Show the last result again within", "reuse", "0 = always scan afresh", "h")}
      </div>
      <label className="mt-4 flex items-center gap-2 font-dm text-sm text-[var(--a-ink)]">
        <input type="checkbox" name="free" checked={f.free} onChange={(e) => setF({ ...f, free: e.target.checked })} />
        The first scan of a site is free (shown on the home page and the AI Agent Readiness page)
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block font-dm text-xs font-semibold text-[var(--a-ink-3)]">
          Help email (the &ldquo;Email us&rdquo; button in the buyer&rsquo;s PDF)
          <input name="helpEmail" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={`${input} mt-1`} />
        </label>
        <label className="block font-dm text-xs font-semibold text-[var(--a-ink-3)]">
          Help number for texts (the &ldquo;Text us&rdquo; button; empty hides it)
          <input name="helpPhone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} className={`${input} mt-1`} />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-[var(--a-blue)] px-4 py-2.5 font-dm text-sm font-semibold text-white disabled:opacity-60" data-testid="agent-settings-save">
          {busy && <Loader2 size={15} className="animate-spin" aria-hidden />} Save
        </button>
        {msg && <span role="status" className={`font-dm text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
