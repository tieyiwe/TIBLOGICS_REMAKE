"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import { SPONSOR_KINDS, SPONSOR_SUPPORT } from "@/lib/learn/scholarship/sponsor-config";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const input =
  "mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-sm text-[var(--ink)] focus:border-[var(--blue2)] focus:outline-none focus:ring-2 focus:ring-[var(--blue2)]/20";
const label = "block text-sm font-semibold text-[var(--ink)]";

type Field = "name" | "email" | "orgName" | "kind" | "country" | "support" | "message" | "website";

/** "Become a sponsor" for the Tilo Vision Scholarship (POST /api/scholarship/sponsor). */
export default function SponsorForm() {
  const t = useT();
  const [f, setF] = useState<Record<Field, string>>({ name: "", email: "", orgName: "", kind: "", country: "", support: "", message: "", website: "" });
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const set = (k: Field, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setError("");
  };
  const valid = f.name.trim().length >= 2 && EMAIL_RE.test(f.email.trim()) && !!f.kind && consent;

  if (state === "done") {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center" role="status" data-testid="sponsor-done">
        <p className="text-lg font-black text-emerald-900">{t("learn.sponsor.form.done.title")}</p>
        <p className="mt-2 text-sm text-emerald-900">{t("learn.sponsor.form.done.body", { email: f.email.trim() })}</p>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      data-testid="sponsor-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid) return setError(t("learn.sponsor.form.invalid"));
        setState("sending");
        try {
          const res = await fetch("/api/scholarship/sponsor", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: f.name.trim(),
              email: f.email.trim(),
              orgName: f.orgName.trim() || null,
              kind: f.kind,
              country: f.country.trim() || null,
              support: f.support || null,
              message: f.message.trim() || null,
              consent,
              website: f.website,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || t("learn.sponsor.form.generic"));
          setState("done");
        } catch (err) {
          setError(err instanceof Error ? err.message : t("learn.sponsor.form.generic"));
          setState("idle");
        }
      }}
    >
      {/* Only bots fill this. */}
      <input type="text" value={f.website} onChange={(e) => set("website", e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          {t("learn.sponsor.form.name")}
          <input className={input} value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" maxLength={120} required data-testid="sponsor-name" />
        </label>
        <label className={label}>
          {t("learn.sponsor.form.email")}
          <input className={input} type="email" value={f.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" maxLength={254} required data-testid="sponsor-email" />
        </label>
        <label className={label}>
          {t("learn.sponsor.form.kind")}
          <select className={input} value={f.kind} onChange={(e) => set("kind", e.target.value)} required data-testid="sponsor-kind">
            <option value="">{t("learn.sponsor.form.choose")}</option>
            {SPONSOR_KINDS.map((k) => (
              <option key={k} value={k}>{t(`learn.sponsor.kind.${k}`)}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("learn.sponsor.form.orgName")}
          <input className={input} value={f.orgName} onChange={(e) => set("orgName", e.target.value)} autoComplete="organization" maxLength={160} />
        </label>
        <label className={label}>
          {t("learn.sponsor.form.support")}
          <select className={input} value={f.support} onChange={(e) => set("support", e.target.value)} data-testid="sponsor-support">
            <option value="">{t("learn.sponsor.form.choose")}</option>
            {SPONSOR_SUPPORT.map((k) => (
              <option key={k} value={k}>{t(`learn.sponsor.support.${k}`)}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("learn.sponsor.form.country")}
          <input className={input} value={f.country} onChange={(e) => set("country", e.target.value)} autoComplete="country-name" maxLength={80} />
        </label>
        <label className={`${label} sm:col-span-2`}>
          {t("learn.sponsor.form.message")}
          <textarea className={`${input} min-h-24`} value={f.message} onChange={(e) => set("message", e.target.value)} maxLength={2000} placeholder={t("learn.sponsor.form.messagePh")} />
        </label>
      </div>
      <label className="flex items-start gap-3 text-sm text-[var(--ink2)]">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={consent} onChange={(e) => { setConsent(e.target.checked); setError(""); }} data-testid="sponsor-consent" />
        {t("learn.sponsor.form.consent")}
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" data-testid="sponsor-error">{error}</p>}
      <button
        type="submit"
        disabled={state === "sending"}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--ink)] px-6 text-base font-black text-white hover:opacity-90 disabled:opacity-60 sm:w-auto"
        data-testid="sponsor-submit"
      >
        {state === "sending" ? t("learn.sponsor.form.busy") : t("learn.sponsor.form.submit")}
      </button>
    </form>
  );
}
