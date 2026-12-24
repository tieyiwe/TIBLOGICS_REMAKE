"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Link2, Loader2, Lock, Printer, RefreshCw } from "lucide-react";

// Small client pieces of the kit page. Labels come from the server, already
// in the kit's language.

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function PrintButton({ label, dark = false }: { label: string; dark?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`inline-flex min-h-[44px] items-center gap-2 font-dm text-sm ${dark ? "text-white/80 hover:text-white" : "btn-secondary !px-4 !py-2"}`}
    >
      <Printer size={15} aria-hidden /> {label}
    </button>
  );
}

export function CopyTextButton({ text, label, done, failed }: { text: string; label: string; done: string; failed: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        onClick={async () => {
          setState((await copy(text)) ? "done" : "failed");
          setTimeout(() => setState("idle"), 2500);
        }}
        className="btn-secondary !px-4 !py-2 min-h-[44px] text-sm"
      >
        {state === "done" ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />} {state === "done" ? done : label}
      </button>
      {state === "failed" && <span role="alert" className="mt-1 font-dm text-xs text-red-600">{failed}</span>}
    </span>
  );
}

export function CopyLinkButton({ label, done }: { label: string; done: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copy(window.location.href.split("?")[0])) {
          setOk(true);
          setTimeout(() => setOk(false), 2000);
        }
      }}
      className="inline-flex min-h-[44px] items-center gap-1.5 font-dm text-sm font-semibold text-[#2251A3] hover:underline"
    >
      {ok ? <Check size={15} aria-hidden /> : <Link2 size={15} aria-hidden />} {ok ? done : label}
    </button>
  );
}

/** Refreshes the page every few seconds while the kit is being paid for or written. */
export function AutoRefresh({ every = 6000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), every);
    return () => clearInterval(id);
  }, [router, every]);
  return null;
}

export function RetryButton({ token, label, busyLabel, fallback }: { token: string; label: string; busyLabel: string; fallback: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function retry() {
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/tools/ai-policy/${token}/retry`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    if (res && (res.ok || res.status === 202)) {
      router.refresh();
      return;
    }
    setBusy(false);
    setMsg(typeof d.error === "string" ? d.error : fallback);
  }
  return (
    <div>
      <button type="button" onClick={retry} disabled={busy} className="btn-primary mt-4 disabled:opacity-60">
        {busy ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <RefreshCw size={15} aria-hidden />} {busy ? busyLabel : label}
      </button>
      {msg && <p role="alert" className="mt-3 font-dm text-sm text-red-600">{msg}</p>}
    </div>
  );
}

export function CheckoutButton({ token, label, fallback }: { token: string; label: string; fallback: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/tools/ai-policy/${token}/checkout`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok && typeof d.url === "string" && d.url.startsWith("https://")) {
      window.location.href = d.url;
      return;
    }
    setBusy(false);
    setMsg(typeof d.error === "string" ? d.error : fallback);
  }
  return (
    <div>
      <button type="button" onClick={go} disabled={busy} className="btn-accent w-full sm:w-auto justify-center disabled:opacity-60" data-testid="policy-checkout">
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Lock size={16} aria-hidden />} {label}
      </button>
      {msg && <p role="alert" className="mt-3 font-dm text-sm text-red-600">{msg}</p>}
    </div>
  );
}
