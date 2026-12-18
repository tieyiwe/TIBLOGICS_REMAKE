"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";
import { ORG_SIZES, ORG_TYPES } from "@/lib/learn/orgs/config";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const input =
  "mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-sm text-[var(--ink)] focus:border-[var(--blue2)] focus:outline-none focus:ring-2 focus:ring-[var(--blue2)]/20";
const label = "block text-sm font-semibold text-[var(--ink)]";

type Field = "orgName" | "orgType" | "members" | "country" | "city" | "contactName" | "contactRole" | "email" | "phone" | "website" | "goals" | "company";

/** ARFA for organizations: the request for a custom package (POST /api/learn/organizations). */
export default function OrgInquiryForm() {
  const t = useT();
  const [f, setF] = useState<Record<Field, string>>({ orgName: "", orgType: "", members: "", country: "", city: "", contactName: "", contactRole: "", email: "", phone: "", website: "", goals: "", company: "" });
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [reference, setReference] = useState<string | null>(null);
  const set = (k: Field, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setError("");
  };
  const valid =
    f.orgName.trim().length >= 2 && !!f.orgType && !!f.members && f.country.trim().length >= 2 && f.contactName.trim().length >= 2 && EMAIL_RE.test(f.email.trim()) && consent;

  if (state === "done") {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center" role="status" data-testid="org-done">
        <p className="text-lg font-black text-emerald-900">{t("learn.org.form.done.title")}</p>
        <p className="mt-2 text-sm text-emerald-900">{t("learn.org.form.done.body", { email: f.email.trim(), ref: reference ?? "" })}</p>
      </div>
    );
  }

  return (
    <form
      className="space-y-5"
      data-testid="org-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid) return setError(t("learn.org.form.invalid"));
        setState("sending");
        try {
          const res = await fetch("/api/learn/organizations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null])), orgType: f.orgType, members: f.members, consent }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || t("learn.org.form.generic"));
          setReference(data.reference ?? null);
          setState("done");
        } catch (err) {
          setError(err instanceof Error ? err.message : t("learn.org.form.generic"));
          setState("idle");
        }
      }}
    >
      {/* Only bots fill this. */}
      <input type="text" name="company" value={f.company} onChange={(e) => set("company", e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${label} sm:col-span-2`}>
          {t("learn.org.form.orgName")}
          <input className={input} value={f.orgName} onChange={(e) => set("orgName", e.target.value)} autoComplete="organization" maxLength={160} required data-testid="org-name" />
        </label>
        <label className={label}>
          {t("learn.org.form.orgType")}
          <select className={input} value={f.orgType} onChange={(e) => set("orgType", e.target.value)} required data-testid="org-type">
            <option value="">{t("learn.org.form.choose")}</option>
            {ORG_TYPES.map((x) => (
              <option key={x} value={x}>{t(`learn.org.type.${x}`)}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("learn.org.form.members")}
          <select className={input} value={f.members} onChange={(e) => set("members", e.target.value)} required data-testid="org-members">
            <option value="">{t("learn.org.form.choose")}</option>
            {ORG_SIZES.map((x) => (
              <option key={x} value={x}>{t(`learn.org.size.${x}`)}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("learn.org.form.country")}
          <input className={input} value={f.country} onChange={(e) => set("country", e.target.value)} autoComplete="country-name" maxLength={80} required data-testid="org-country" />
        </label>
        <label className={label}>
          {t("learn.org.form.city")}
          <input className={input} value={f.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" maxLength={80} />
        </label>
        <label className={label}>
          {t("learn.org.form.contactName")}
          <input className={input} value={f.contactName} onChange={(e) => set("contactName", e.target.value)} autoComplete="name" maxLength={120} required data-testid="org-contact" />
        </label>
        <label className={label}>
          {t("learn.org.form.contactRole")}
          <input className={input} value={f.contactRole} onChange={(e) => set("contactRole", e.target.value)} autoComplete="organization-title" maxLength={120} />
        </label>
        <label className={label}>
          {t("learn.org.form.email")}
          <input className={input} type="email" value={f.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" maxLength={254} required data-testid="org-email" />
        </label>
        <label className={label}>
          {t("learn.org.form.phone")}
          <input className={input} type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" maxLength={30} />
        </label>
        <label className={`${label} sm:col-span-2`}>
          {t("learn.org.form.website")}
          <input className={input} value={f.website} onChange={(e) => set("website", e.target.value)} autoComplete="url" maxLength={200} />
        </label>
        <label className={`${label} sm:col-span-2`}>
          {t("learn.org.form.goals")}
          <textarea className={`${input} min-h-28`} value={f.goals} onChange={(e) => set("goals", e.target.value)} maxLength={2000} placeholder={t("learn.org.form.goalsPh")} />
        </label>
      </div>
      <label className="flex items-start gap-3 text-sm text-[var(--ink2)]">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={consent} onChange={(e) => { setConsent(e.target.checked); setError(""); }} data-testid="org-consent" />
        {t("learn.org.form.consent")}
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" data-testid="org-error">{error}</p>}
      <button
        type="submit"
        disabled={state === "sending"}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--ink)] px-6 text-base font-black text-white hover:opacity-90 disabled:opacity-60 sm:w-auto"
        data-testid="org-submit"
      >
        {state === "sending" ? t("learn.org.form.busy") : t("learn.org.form.submit")}
      </button>
    </form>
  );
}
