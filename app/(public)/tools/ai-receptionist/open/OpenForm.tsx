"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Loader2, MailCheck } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// Asks for the owner's email; or, opened from that email (#k=...), offers
// the button that opens the receptionist. A button, not automatic: mail
// scanners open links, and the key works only once.

const STORE = "tib-rcp-last";

async function post(body: unknown) {
  try {
    const r = await fetch("/api/receptionist/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: r.ok, refused: r.status >= 400 && r.status < 500 && r.status !== 429, data: (await r.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return { ok: false, refused: false, data: {} as Record<string, unknown> };
  }
}

export default function OpenForm() {
  const t = useT();
  const [key, setKey] = useState<string | null>(null);
  const [here, setHere] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const read = () => setKey(/^#k=(.{20,200})$/.exec(window.location.hash)?.[1] ?? null);
    read();
    window.addEventListener("hashchange", read);
    // The one last built in this browser opens straight away.
    try {
      const p = (JSON.parse(localStorage.getItem(STORE) ?? "null") as { managePath?: string } | null)?.managePath;
      if (p && /^\/tools\/ai-receptionist\/m\/[A-Za-z0-9_-]{43}$/.test(p)) setHere(p);
    } catch {
      /* nothing remembered */
    }
    return () => window.removeEventListener("hashchange", read);
  }, []);

  async function go(body: unknown) {
    setBusy(true);
    setErr(null);
    const r = await post(body);
    if (typeof r.data.path === "string" && r.data.path.startsWith("/tools/ai-receptionist/m/")) {
      // This browser may remember the old link of the same receptionist.
      try {
        const last = JSON.parse(localStorage.getItem(STORE) ?? "null") as { publicId?: string } | null;
        if (last?.publicId === r.data.publicId) localStorage.setItem(STORE, JSON.stringify({ publicId: r.data.publicId, managePath: r.data.path }));
      } catch {
        /* nothing remembered */
      }
      window.location.replace(r.data.path);
      return;
    }
    setBusy(false);
    if (r.ok) setSent(true);
    else {
      setErr(String(r.data.error ?? t("tools.rcp.err.network")));
      // Offline or busy: the key was not used, so it can be tried again.
      if (key && r.refused) setKey(null);
    }
  }

  if (sent) {
    return (
      <p className="mt-7 flex items-start gap-3 rounded-2xl bg-[#EDF8F3] p-5 font-dm text-sm leading-relaxed text-[#0B5D4D]" role="status" data-testid="rcp-open-sent">
        <MailCheck size={20} className="mt-0.5 shrink-0" aria-hidden /> {t("tools.rcp.open.sent")}
      </p>
    );
  }
  if (key) {
    return (
      <div className="mt-7">
        <button type="button" disabled={busy} onClick={() => go({ key })} className="btn-primary w-full justify-center py-3.5 disabled:opacity-60" data-testid="rcp-open-key">
          {t("tools.rcp.open.go")} {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <ArrowRight size={17} aria-hidden />}
        </button>
        <p className="mt-3 font-dm text-xs leading-relaxed text-[#5A6E84]">{t("tools.rcp.open.newLink")}</p>
      </div>
    );
  }
  return (
    <>
      {here && (
        <a href={here} className="mt-7 flex items-center justify-between gap-3 rounded-2xl bg-[#F2F5F9] p-4 font-dm text-sm font-semibold text-[#0D1B2A] hover:bg-[#E8EDF4]">
          {t("tools.rcp.open.here")} <ArrowRight size={16} className="shrink-0" aria-hidden />
        </a>
      )}
      <form
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault();
          void go({ email });
        }}
        data-testid="rcp-open-form"
      >
        <label className="block">
          <span className="font-dm text-sm font-semibold text-[#0D1B2A]">{t("tools.rcp.form.email")}</span>
          <input type="email" required maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-[#D2DCE8] bg-white px-4 py-3 font-dm text-base text-[#0D1B2A] focus:border-[#2251A3] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20" />
        </label>
        {err && <p className="mt-3 font-dm text-sm text-red-700" role="alert">{err}</p>}
        <button type="submit" disabled={busy} className="btn-primary mt-5 w-full justify-center py-3.5 disabled:opacity-60">
          {t("tools.rcp.open.send")} {busy && <Loader2 size={16} className="animate-spin" aria-hidden />}
        </button>
        <p className="mt-4 font-dm text-xs leading-relaxed text-[#5A6E84]">
          {t("tools.rcp.open.noEmail")} <a href="/contact?topic=receptionist" className="font-semibold text-[#2251A3] underline">{t("tools.rcp.open.contact")}</a>
        </p>
      </form>
    </>
  );
}
