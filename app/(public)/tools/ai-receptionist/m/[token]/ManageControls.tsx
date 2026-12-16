"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, CreditCard, Loader2, Plus, RefreshCw, Rocket, Save, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// The interactive parts of the owner's manage page. Every call carries the
// manage token in its path; the server checks it each time.

const input =
  "w-full px-3.5 py-2.5 border border-[#D2DCE8] rounded-xl text-base sm:text-sm font-dm text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20 focus:border-[#2251A3] bg-white";
const label = "font-dm text-xs font-semibold text-[#3A4A5C]";

async function post(path: string, body?: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  try {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, data: {} };
  }
}

/** While a build runs, refresh the page every few seconds. */
export function BuildingRefresher() {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}

interface SettingsValue {
  greeting: string;
  hoursOverride: string;
  leadEmail: string;
  extraFaqs: Array<{ q: string; a: string }>;
}

export function SettingsForm({ token, initial, defaults }: { token: string; initial: SettingsValue; defaults: { greeting: string; hours: string; email: string } }) {
  const t = useT();
  const router = useRouter();
  const [s, setS] = useState<SettingsValue>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await post(`/api/receptionist/m/${token}/settings`, {
      ...s,
      extraFaqs: s.extraFaqs.filter((f) => f.q.trim() && f.a.trim()),
    });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: t("tools.rcp.manage.saved") } : { ok: false, text: String(r.data.error ?? t("tools.rcp.err.network")) });
    if (r.ok) router.refresh();
  }

  const setFaq = (i: number, k: "q" | "a", v: string) => setS({ ...s, extraFaqs: s.extraFaqs.map((f, j) => (j === i ? { ...f, [k]: v } : f)) });

  return (
    <form onSubmit={save} className="space-y-4" data-testid="rcp-settings">
      <label className="block">
        <span className={label}>{t("tools.rcp.manage.greeting")}</span>
        <textarea className={`${input} mt-1 min-h-[70px]`} maxLength={300} value={s.greeting} placeholder={defaults.greeting} onChange={(e) => setS({ ...s, greeting: e.target.value })} />
      </label>
      <label className="block">
        <span className={label}>{t("tools.rcp.manage.hours")}</span>
        <textarea className={`${input} mt-1 min-h-[60px]`} maxLength={600} value={s.hoursOverride} placeholder={defaults.hours || t("tools.rcp.manage.hoursPh")} onChange={(e) => setS({ ...s, hoursOverride: e.target.value })} />
      </label>
      <label className="block">
        <span className={label}>{t("tools.rcp.manage.leadEmail")}</span>
        <input className={`${input} mt-1`} type="email" maxLength={200} value={s.leadEmail} placeholder={defaults.email || "you@example.com"} onChange={(e) => setS({ ...s, leadEmail: e.target.value })} />
        <span className="mt-1 block font-dm text-xs text-[#7A8FA6]">{t("tools.rcp.manage.leadEmailHint")}</span>
      </label>

      <div>
        <p className={label}>{t("tools.rcp.manage.faqs")}</p>
        <div className="mt-2 space-y-3">
          {s.extraFaqs.map((f, i) => (
            <div key={i} className="rounded-xl border border-[#E3E9F2] bg-[#F7F9FC] p-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1 space-y-2">
                  <input className={input} maxLength={200} value={f.q} placeholder={t("tools.rcp.manage.faqQ")} aria-label={t("tools.rcp.manage.faqQ")} onChange={(e) => setFaq(i, "q", e.target.value)} />
                  <textarea className={`${input} min-h-[60px]`} maxLength={800} value={f.a} placeholder={t("tools.rcp.manage.faqA")} aria-label={t("tools.rcp.manage.faqA")} onChange={(e) => setFaq(i, "a", e.target.value)} />
                </div>
                <button type="button" className="rounded-lg p-2 text-[#7A8FA6] hover:bg-white hover:text-red-700" aria-label={t("tools.rcp.manage.faqRemove")} onClick={() => setS({ ...s, extraFaqs: s.extraFaqs.filter((_, j) => j !== i) })}>
                  <Trash2 size={16} aria-hidden />
                </button>
              </div>
            </div>
          ))}
        </div>
        {s.extraFaqs.length < 20 && (
          <button type="button" className="btn-ghost mt-2 text-sm" onClick={() => setS({ ...s, extraFaqs: [...s.extraFaqs, { q: "", a: "" }] })}>
            <Plus size={14} aria-hidden /> {t("tools.rcp.manage.faqAdd")}
          </button>
        )}
      </div>

      {msg && <p className={`font-dm text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
      <button type="submit" disabled={busy} className="btn-primary disabled:opacity-60">
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Save size={16} aria-hidden />} {t("tools.rcp.manage.save")}
      </button>
    </form>
  );
}

/** `nextLabel`: when the next rebuild is allowed, formatted by the server; null when allowed now. */
export function RebuildButton({ token, nextLabel }: { token: string; nextLabel: string | null }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const waiting = !!nextLabel;

  async function go() {
    setBusy(true);
    setErr(null);
    const r = await post(`/api/receptionist/m/${token}/rebuild`);
    setBusy(false);
    if (r.ok) router.refresh();
    else setErr(String(r.data.error ?? t("tools.rcp.err.network")));
  }

  return (
    <div>
      <button type="button" onClick={go} disabled={busy || waiting} className="btn-secondary text-sm disabled:opacity-60">
        {busy ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <RefreshCw size={15} aria-hidden />} {t("tools.rcp.manage.rebuild")}
      </button>
      {nextLabel && <p className="mt-1.5 font-dm text-xs text-[#7A8FA6]">{t("tools.rcp.manage.rebuildNext", { when: nextLabel })}</p>}
      {err && <p className="mt-1.5 font-dm text-xs text-red-700" role="alert">{err}</p>}
    </div>
  );
}

export function PlanActions({ token, live, hasCustomer, ready }: { token: string; live: boolean; hasCustomer: boolean; ready: boolean }) {
  const t = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function go(kind: "checkout" | "billing") {
    setBusy(kind);
    setErr(null);
    const r = await post(`/api/receptionist/m/${token}/${kind}`);
    if (r.ok && typeof r.data.url === "string" && /^https:\/\//.test(r.data.url)) {
      window.location.href = r.data.url;
      return;
    }
    setBusy(null);
    setErr(String(r.data.error ?? t("tools.rcp.err.network")));
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      {!live && (
        <button type="button" onClick={() => go("checkout")} disabled={!!busy || !ready} className="btn-primary justify-center disabled:opacity-60" data-testid="rcp-go-live">
          {busy === "checkout" ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Rocket size={16} aria-hidden />} {t("tools.rcp.manage.goLive")}
        </button>
      )}
      {hasCustomer && (
        <button type="button" onClick={() => go("billing")} disabled={!!busy} className="btn-secondary justify-center disabled:opacity-60">
          {busy === "billing" ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <CreditCard size={16} aria-hidden />} {t("tools.rcp.manage.billing")}
        </button>
      )}
      {err && <p className="font-dm text-sm text-red-700 sm:basis-full" role="alert">{err}</p>}
    </div>
  );
}

export function CopyBox({ text, testId = "rcp-embed-code", label }: { text: string; testId?: string; label?: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <div className="min-w-0">
      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-[#0D1B2A] p-4 font-mono text-xs leading-relaxed text-[#E8EEF6]" data-testid={testId}>{text}</pre>
      <button
        type="button"
        className="btn-ghost mt-2 text-sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setDone(true);
          } catch {
            /* select by hand */
          }
        }}
      >
        {done ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {done ? t("tools.rcp.copied") : label ?? t("tools.rcp.manage.copyCode")}
      </button>
    </div>
  );
}

/** One click: the TIBLOGICS team installs the receptionist on the owner's site. */
export function InstallForMe({ token }: { token: string }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  return (
    <div className="rounded-xl border border-[#F1D9C3] bg-[#FFF6EE] p-4" data-testid="rcp-install-for-me">
      <p className="font-syne text-base font-bold text-[#0D1B2A]">{t("tools.rcp.install.oneClickTitle")}</p>
      <p className="mt-1 font-dm text-sm text-[#3A4A5C]">{t("tools.rcp.install.oneClickBody")}</p>
      {state === "done" ? (
        <p className="mt-3 inline-flex items-center gap-1.5 font-dm text-sm font-semibold text-[#0E7C66]" role="status"><Check size={16} aria-hidden /> {t("tools.rcp.install.oneClickDone")}</p>
      ) : (
        <button
          type="button"
          className="btn-primary mt-3 justify-center disabled:opacity-60"
          disabled={state === "busy"}
          data-testid="rcp-install-button"
          onClick={async () => {
            setState("busy");
            try {
              const r = await fetch(`/api/receptionist/m/${encodeURIComponent(token)}/install`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
              setState(r.ok ? "done" : "error");
            } catch {
              setState("error");
            }
          }}
        >
          {state === "busy" ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Rocket size={16} aria-hidden />} {t("tools.rcp.install.oneClickButton")}
        </button>
      )}
      {state === "error" && <p className="mt-2 font-dm text-sm text-red-700" role="alert">{t("tools.rcp.err.network")}</p>}
    </div>
  );
}
