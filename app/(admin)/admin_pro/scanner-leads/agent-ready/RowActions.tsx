"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

// One check's actions: send the purchase email again, or give the report or kit.

export default function RowActions({ id, tier, email }: { id: string; tier: string; email: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function call(body: Record<string, unknown>, key: string, done: string) {
    setBusy(key);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/scanner-leads/agent-ready", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...body }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string; emailed?: boolean };
      if (!res.ok) throw new Error(data.error || "Failed");
      setMsg({ ok: data.emailed !== false, text: data.emailed === false ? `Given, but the email failed: ${data.error ?? ""}` : done });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Failed" });
    } finally {
      setBusy(null);
    }
  }

  function grant(t: "report" | "kit") {
    const to = window.prompt(`Give the ${t === "kit" ? "fix kit" : "full report"} for free and email it to:`, email ?? "");
    if (to === null) return;
    void call({ action: "grant", tier: t, email: to.trim() || undefined }, t, `Given and emailed to ${to || email}`);
  }

  const btn = "inline-flex items-center gap-1 whitespace-nowrap font-dm text-sm text-[var(--a-blue)] hover:underline disabled:opacity-50";
  return (
    <div className="flex flex-col items-start gap-1.5" data-testid="agent-row-actions">
      {tier !== "free" && (
        <button type="button" className={btn} disabled={!!busy} onClick={() => call({ action: "resend" }, "resend", "Email sent again")} data-testid="agent-resend">
          {busy === "resend" && <Loader2 size={13} className="animate-spin" aria-hidden />} Resend email
        </button>
      )}
      {tier === "free" && (
        <button type="button" className={btn} disabled={!!busy} onClick={() => grant("report")} data-testid="agent-grant-report">
          {busy === "report" && <Loader2 size={13} className="animate-spin" aria-hidden />} Give report
        </button>
      )}
      {tier !== "kit" && (
        <button type="button" className={btn} disabled={!!busy} onClick={() => grant("kit")} data-testid="agent-grant-kit">
          {busy === "kit" && <Loader2 size={13} className="animate-spin" aria-hidden />} Give fix kit
        </button>
      )}
      {msg && <span role="status" className={`max-w-[200px] font-dm text-[11px] ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
    </div>
  );
}
