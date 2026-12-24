"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";

export default function ResendButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function go() {
    if (!window.confirm("Send this email again to the same address?")) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/scanner-leads/deliveries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(d.error || "Not sent");
      setMsg({ ok: true, text: "Sent again" });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Not sent" });
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={go} disabled={busy} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--a-border)] px-2.5 py-1.5 font-dm text-xs font-semibold text-[var(--a-ink)] hover:bg-[var(--a-surface-2)] disabled:opacity-60" data-testid="delivery-resend">
        {busy ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Send size={13} aria-hidden />} Resend
      </button>
      {msg && <span role="status" className={`font-dm text-xs ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
    </span>
  );
}
