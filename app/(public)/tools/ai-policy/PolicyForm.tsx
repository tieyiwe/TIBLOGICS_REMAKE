"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n/client";
import { DATA_KINDS, DISCLOSURE, ORG_TYPES, PUBLIC_FACING, SIZES, TOOL_BRANDS, TOOLS } from "@/lib/policy/answers";

// The 11-step form: one question per screen, a progress bar, Back and Next.
// The draft is kept in this browser so a reload does not lose it. Answers go
// to /api/tools/ai-policy, which returns the private link to the preview.

const input =
  "w-full px-3.5 py-3 border border-[#D2DCE8] rounded-xl text-base font-dm text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20 focus:border-[#2251A3] bg-white";
const DRAFT_KEY = "tiblogics-ai-policy-draft";

type Step = "orgName" | "orgType" | "size" | "region" | "tools" | "data" | "approver" | "publicFacing" | "disclosure" | "locale" | "email";
const STEPS: Step[] = ["orgName", "orgType", "size", "region", "tools", "data", "approver", "publicFacing", "disclosure", "locale", "email"];

interface Form {
  orgName: string;
  orgType: string;
  size: string;
  region: string;
  tools: string[];
  otherTool: string;
  data: string[];
  approver: string;
  publicFacing: string;
  disclosure: string;
  locale: string;
  email: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function valid(step: Step, f: Form): boolean {
  const len = (s: string, min: number, max: number) => s.trim().length >= min && s.trim().length <= max;
  switch (step) {
    case "orgName": return len(f.orgName, 2, 120);
    case "region": return len(f.region, 2, 80);
    case "approver": return len(f.approver, 2, 80);
    case "tools": return f.otherTool.trim().length <= 60;
    case "data": return f.data.length > 0;
    case "email": return f.email.trim().length <= 200 && EMAIL.test(f.email.trim());
    default: return !!f[step];
  }
}

export default function PolicyForm() {
  const t = useT();
  const siteLocale = useLocale();
  const router = useRouter();
  const [f, setF] = useState<Form>({
    orgName: "", orgType: "", size: "", region: "", tools: [], otherTool: "", data: [], approver: "",
    publicFacing: "", disclosure: "", locale: siteLocale === "fr" ? "fr" : "en", email: "",
  });
  const [i, setI] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [website, setWebsite] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
      if (saved && typeof saved === "object" && saved.f) setF((p) => ({ ...p, ...saved.f }));
      if (Number.isInteger(saved?.i) && saved.i >= 0 && saved.i < STEPS.length) setI(saved.i);
    } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ f, i })); } catch { /* storage unavailable */ }
  }, [f, i]);
  // Screen readers and keyboards land on the new question.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [i]);

  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    setError(null);
  };
  const toggle = (k: "tools" | "data", v: string) =>
    set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);
  const go = (n: number) => {
    moved.current = true;
    setError(null);
    setI(n);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid(step, f)) {
      setError(t(`tools.policy.err.${step === "tools" ? "otherTool" : step}`));
      return;
    }
    if (!last) return go(i + 1);
    const firstBad = STEPS.findIndex((s) => !valid(s, f));
    if (firstBad >= 0) {
      go(firstBad);
      setError(t(`tools.policy.err.${STEPS[firstBad] === "tools" ? "otherTool" : STEPS[firstBad]}`));
      return;
    }
    setBusy(true);
    setError(null);
    const body = { ...f, otherTool: f.tools.includes("other") ? f.otherTool : "", website };
    const res = await fetch("/api/tools/ai-policy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok && typeof d.token === "string") {
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ }
      router.push(`/tools/ai-policy/k/${d.token}`);
      return;
    }
    setBusy(false);
    const at = typeof d.field === "string" ? STEPS.indexOf(d.field === "otherTool" ? "tools" : (d.field as Step)) : -1;
    if (at >= 0 && at !== i) go(at);
    setError(typeof d.error === "string" ? d.error : t("tools.policy.api.network"));
  }

  const question = t(`tools.policy.f.q.${step}`);
  const hintKey = `tools.policy.f.h.${step}`;
  const hint = t(hintKey);
  const pct = Math.round(((i + 1) / STEPS.length) * 100);

  return (
    <form onSubmit={submit} noValidate className="bg-white border border-[#D2DCE8] rounded-2xl p-5 sm:p-8" data-testid="policy-form">
      <div className="flex items-center justify-between gap-3 font-dm text-xs font-semibold text-[#7A8FA6]">
        <span>{t("tools.policy.f.progress", { n: i + 1, total: STEPS.length })}</span>
        <span aria-hidden>{pct}%</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-[#E6EBF1] overflow-hidden" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1} aria-label={t("tools.policy.f.progress", { n: i + 1, total: STEPS.length })}>
        <div className="h-full rounded-full bg-[#E8731C] transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>

      {/* Honeypot: hidden from people and assistive technology. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
      </div>

      <fieldset className="mt-6 min-w-0" aria-describedby={hint !== hintKey ? "policy-hint" : undefined}>
        <legend className="sr-only">{question}</legend>
        <h3 ref={heading} tabIndex={-1} className="font-syne font-bold text-xl sm:text-2xl text-[#0D1B2A] focus:outline-none">{question}</h3>
        {hint !== hintKey && <p id="policy-hint" className="font-dm text-sm text-[#7A8FA6] mt-1">{hint}</p>}

        <div className="mt-5">
          {step === "orgName" && (
            <input className={input} value={f.orgName} onChange={(e) => set("orgName", e.target.value)} maxLength={120} autoComplete="organization" placeholder={t("tools.policy.f.ph.orgName")} aria-label={question} />
          )}
          {step === "region" && (
            <input className={input} value={f.region} onChange={(e) => set("region", e.target.value)} maxLength={80} autoComplete="country-name" placeholder={t("tools.policy.f.ph.region")} aria-label={question} />
          )}
          {step === "approver" && (
            <input className={input} value={f.approver} onChange={(e) => set("approver", e.target.value)} maxLength={80} placeholder={t("tools.policy.f.ph.approver")} aria-label={question} />
          )}
          {step === "email" && (
            <input className={input} type="email" inputMode="email" value={f.email} onChange={(e) => set("email", e.target.value)} maxLength={200} autoComplete="email" placeholder={t("tools.policy.f.ph.email")} aria-label={question} />
          )}

          {step === "orgType" && (
            <Choices name="orgType" value={f.orgType} onChange={(v) => set("orgType", v)} options={ORG_TYPES.map((v) => ({ v, label: t(`tools.policy.f.type.${v}`) }))} />
          )}
          {step === "size" && (
            <Choices name="size" cols={4} value={f.size} onChange={(v) => set("size", v)} options={SIZES.map((v) => ({ v, label: v.replace("-", "–"), sub: t("tools.policy.f.size.suffix") }))} />
          )}
          {step === "publicFacing" && (
            <Choices name="publicFacing" cols={3} value={f.publicFacing} onChange={(v) => set("publicFacing", v)} options={PUBLIC_FACING.map((v) => ({ v, label: t(`tools.policy.f.pf.${v}`) }))} />
          )}
          {step === "disclosure" && (
            <Choices name="disclosure" cols={1} value={f.disclosure} onChange={(v) => set("disclosure", v)} options={DISCLOSURE.map((v) => ({ v, label: t(`tools.policy.f.disc.${v}`), sub: t(`tools.policy.f.disc.${v}.d`) }))} />
          )}
          {step === "locale" && (
            <Choices name="locale" cols={2} value={f.locale} onChange={(v) => set("locale", v)} options={["en", "fr"].map((v) => ({ v, label: t(`tools.policy.f.locale.${v}`) }))} />
          )}

          {step === "tools" && (
            <>
              <Checks values={f.tools} onToggle={(v) => toggle("tools", v)} options={TOOLS.map((v) => ({ v, label: TOOL_BRANDS[v] ?? t(`tools.policy.f.tool.${v}`) }))} />
              {f.tools.includes("other") && (
                <input className={`${input} mt-3`} value={f.otherTool} onChange={(e) => set("otherTool", e.target.value)} maxLength={60} placeholder={t("tools.policy.f.otherTool")} aria-label={t("tools.policy.f.otherTool")} />
              )}
            </>
          )}
          {step === "data" && (
            <Checks values={f.data} onToggle={(v) => toggle("data", v)} options={DATA_KINDS.map((v) => ({ v, label: t(`tools.policy.f.data.${v}`) }))} />
          )}
        </div>
      </fieldset>

      {error && <p role="alert" className="mt-4 font-dm text-sm text-red-600">{error}</p>}

      <div className="mt-7 flex items-center justify-between gap-3">
        {i > 0 ? (
          <button type="button" onClick={() => go(i - 1)} className="inline-flex min-h-[44px] items-center gap-1.5 font-dm text-sm font-semibold text-[#3A4A5C] hover:text-[#0D1B2A]">
            <ArrowLeft size={16} aria-hidden /> {t("tools.policy.f.back")}
          </button>
        ) : <span />}
        <button type="submit" disabled={busy} className="btn-primary justify-center disabled:opacity-60" data-testid="policy-next">
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : last ? <Check size={16} aria-hidden /> : null}
          {busy ? t("tools.policy.f.working") : last ? t("tools.policy.f.submit") : t("tools.policy.f.next")}
          {!busy && !last && <ArrowRight size={16} aria-hidden />}
        </button>
      </div>
      {last && <p className="mt-4 font-dm text-xs text-[#7A8FA6]">{t("tools.policy.f.privacy")}</p>}
    </form>
  );
}

function Choices({ name, value, onChange, options, cols = 2 }: {
  name: string; value: string; onChange: (v: string) => void; options: Array<{ v: string; label: string; sub?: string }>; cols?: 1 | 2 | 3 | 4;
}) {
  const grid = cols === 1 ? "" : cols === 2 ? "sm:grid-cols-2" : cols === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4";
  return (
    <div role="radiogroup" className={`grid gap-2.5 ${grid}`}>
      {options.map((o) => {
        const on = value === o.v;
        return (
          <label key={o.v} className={`relative flex min-h-[52px] cursor-pointer flex-col justify-center rounded-xl border px-4 py-3 font-dm transition-colors ${on ? "border-[#0D1B2A] bg-[#0D1B2A] text-white" : "border-[#D2DCE8] bg-white text-[#0D1B2A] hover:border-[#2251A3]"} has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#E8731C]`}>
            <input type="radio" name={name} value={o.v} checked={on} onChange={() => onChange(o.v)} className="sr-only" />
            <span className="text-[15px] font-semibold">{o.label}</span>
            {o.sub && <span className={`text-xs mt-0.5 ${on ? "text-white/75" : "text-[#7A8FA6]"}`}>{o.sub}</span>}
          </label>
        );
      })}
    </div>
  );
}

function Checks({ values, onToggle, options }: { values: string[]; onToggle: (v: string) => void; options: Array<{ v: string; label: string }> }) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {options.map((o) => {
        const on = values.includes(o.v);
        return (
          <label key={o.v} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 font-dm text-[15px] transition-colors ${on ? "border-[#0D1B2A] bg-[#F4F7FB]" : "border-[#D2DCE8] bg-white hover:border-[#2251A3]"} has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#E8731C]`}>
            <input type="checkbox" checked={on} onChange={() => onToggle(o.v)} className="sr-only" />
            <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? "border-[#0D1B2A] bg-[#0D1B2A] text-white" : "border-[#B8C4D3] bg-white"}`}>
              {on && <Check size={13} />}
            </span>
            <span className="text-[#0D1B2A] font-medium">{o.label}</span>
          </label>
        );
      })}
    </div>
  );
}
