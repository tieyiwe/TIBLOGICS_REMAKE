import { Ban, CheckCircle2, AlertTriangle, Scale } from "lucide-react";
import type { PolicyDocument, StaffGuide, PolicyPreview } from "@/lib/policy/kit";
import type { T } from "@/lib/i18n/server";

// The written kit and the free preview, shared by the customer's kit page and
// the admin view. Server components; every model string is React text.

export function PolicyView({ doc, t, prepared }: { doc: PolicyDocument; t: T; prepared: string }) {
  return (
    <article className="policy-doc bg-white border border-[#D2DCE8] rounded-2xl p-5 sm:p-10 print:border-0 print:p-0 print:rounded-none">
      <header className="border-b border-[#E6EBF1] pb-6">
        <h1 className="font-syne font-extrabold text-2xl sm:text-3xl text-[#0D1B2A] leading-tight break-words">{doc.title}</h1>
        <p className="font-dm text-sm text-[#7A8FA6] mt-2 break-words">{prepared}</p>
        <p className="font-dm text-[15px] leading-7 text-[#3A4A5C] mt-4 whitespace-pre-line">{doc.intro}</p>
      </header>

      <nav aria-label={t("tools.policy.k.contents")} className="mt-6 rounded-xl bg-[#F4F7FB] p-5 print:bg-transparent print:border print:border-[#D2DCE8] break-inside-avoid">
        <p className="font-dm text-xs font-semibold uppercase tracking-wider text-[#7A8FA6]">{t("tools.policy.k.contents")}</p>
        <ol className="mt-2 grid sm:grid-cols-2 gap-x-6 gap-y-1 font-dm text-sm text-[#2251A3]">
          {doc.sections.map((s, i) => (
            <li key={s.id} className="min-w-0">
              <a href={`#policy-${s.id}`} className="hover:underline print:no-underline print:text-[#0D1B2A] break-words">
                {i + 1}. {s.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-8 space-y-8">
        {doc.sections.map((s, i) => (
          <section key={s.id} id={`policy-${s.id}`} className="scroll-mt-24">
            <h2 className="font-syne font-bold text-lg sm:text-xl text-[#0D1B2A] break-words break-after-avoid">
              {i + 1}. {s.heading}
            </h2>
            {s.paragraphs.map((p, j) => (
              <p key={j} className="font-dm text-[15px] leading-7 text-[#3A4A5C] mt-2 whitespace-pre-line">{p}</p>
            ))}
            {s.bullets.length > 0 && (
              <ul className="mt-2 list-disc pl-5 space-y-1 font-dm text-[15px] leading-7 text-[#3A4A5C]">
                {s.bullets.map((b, j) => <li key={j}>{b}</li>)}
              </ul>
            )}

            {s.id === "data" && <DataTable doc={doc} t={t} />}

            {s.id === "law" && <LawBlock doc={doc} t={t} />}

            {s.id === "signoff" && <SignOff statement={doc.signOff.statement} t={t} />}
          </section>
        ))}
        {!doc.sections.some((s) => s.id === "law") && <LawBlock doc={doc} t={t} />}
      </div>
    </article>
  );
}

function DataTable({ doc, t }: { doc: PolicyDocument; t: T }) {
  const cols = [
    { key: "never" as const, label: t("tools.policy.k.table.never"), icon: Ban, tone: "border-red-200 bg-red-50 text-red-800" },
    { key: "care" as const, label: t("tools.policy.k.table.care"), icon: AlertTriangle, tone: "border-amber-200 bg-amber-50 text-amber-800" },
    { key: "fine" as const, label: t("tools.policy.k.table.fine"), icon: CheckCircle2, tone: "border-green-200 bg-green-50 text-green-800" },
  ];
  return (
    <div className="mt-4 grid md:grid-cols-3 gap-3 break-inside-avoid print:grid-cols-3">
      {cols.map((c) => (
        <div key={c.key} className="rounded-xl border border-[#E6EBF1] overflow-hidden">
          <p className={`flex items-center gap-2 px-4 py-2 font-dm text-sm font-bold border-b ${c.tone}`}>
            <c.icon size={15} aria-hidden /> {c.label}
          </p>
          <ul className="px-4 py-3 space-y-1.5 font-dm text-sm text-[#3A4A5C] list-disc pl-8">
            {doc.dataTable[c.key].map((x, i) => <li key={i}>{x}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

function LawBlock({ doc, t }: { doc: PolicyDocument; t: T }) {
  return (
    <div className="mt-4 space-y-3">
      {doc.laws.length > 0 && (
        <div className="rounded-xl border border-[#E6EBF1] p-4 break-inside-avoid">
          <p className="flex items-center gap-2 font-dm text-sm font-bold text-[#0D1B2A]"><Scale size={15} aria-hidden /> {t("tools.policy.k.laws")}</p>
          <ul className="mt-2 space-y-1.5 font-dm text-sm text-[#3A4A5C]">
            {doc.laws.map((l, i) => (
              <li key={i}><span className="font-semibold text-[#0D1B2A]">{l.name}</span>: {l.note}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 font-dm text-sm text-amber-900 break-inside-avoid print:bg-transparent">
        <p className="font-bold">{t("tools.policy.k.notLegal")}</p>
        <p className="mt-1">{doc.disclaimer}</p>
      </div>
    </div>
  );
}

function SignOff({ statement, t }: { statement: string; t: T }) {
  const line = (label: string) => (
    <div className="min-w-0">
      <div className="h-8 border-b border-[#7A8FA6]" />
      <p className="font-dm text-xs text-[#7A8FA6] mt-1">{label}</p>
    </div>
  );
  return (
    <div className="mt-4 space-y-6 break-inside-avoid">
      <p className="font-dm text-[15px] leading-7 text-[#0D1B2A] font-medium whitespace-pre-line">{statement}</p>
      <div className="rounded-xl border border-[#D2DCE8] p-5">
        <p className="font-dm text-sm font-bold text-[#0D1B2A]">{t("tools.policy.k.sign.approved")}</p>
        <div className="mt-2 grid sm:grid-cols-2 gap-x-6 gap-y-3 print:grid-cols-2">
          {line(t("tools.policy.k.sign.name"))}
          {line(t("tools.policy.k.sign.role"))}
          {line(t("tools.policy.k.sign.signature"))}
          {line(t("tools.policy.k.sign.date"))}
        </div>
      </div>
      <div className="rounded-xl border border-[#D2DCE8] p-5">
        <p className="font-dm text-sm font-bold text-[#0D1B2A]">{t("tools.policy.k.sign.staff")}</p>
        <p className="font-dm text-sm text-[#3A4A5C] mt-1">{t("tools.policy.k.sign.staffLine")}</p>
        <div className="mt-2 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid grid-cols-3 gap-4">
              {line(t("tools.policy.k.sign.name"))}
              {line(t("tools.policy.k.sign.signature"))}
              {line(t("tools.policy.k.sign.date"))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GuideCard({ guide, t, orgName }: { guide: StaffGuide; t: T; orgName: string }) {
  return (
    <div className="guide-card rounded-2xl border-2 border-[#0D1B2A] bg-white p-5 sm:p-8 print:border print:rounded-none break-inside-avoid">
      <p className="font-dm text-xs font-semibold uppercase tracking-wider text-[#B8500A] break-words">{orgName}</p>
      <h3 className="font-syne font-extrabold text-xl sm:text-2xl text-[#0D1B2A] mt-1 break-words">{guide.title}</h3>
      <p className="font-dm text-[15px] text-[#3A4A5C] mt-2">{guide.intro}</p>
      <div className="mt-5 grid sm:grid-cols-2 gap-4 print:grid-cols-2">
        <DoList title={t("tools.policy.k.do")} items={guide.do} good />
        <DoList title={t("tools.policy.k.dont")} items={guide.dont} />
      </div>
      <p className="mt-5 rounded-xl bg-[#0D1B2A] px-4 py-3 font-dm text-sm text-white print:bg-transparent print:text-[#0D1B2A] print:border print:border-[#0D1B2A]">
        <span className="font-bold">{t("tools.policy.k.guide.contact")}</span> {guide.contact}
      </p>
    </div>
  );
}

function DoList({ title, items, good = false }: { title: string; items: string[]; good?: boolean }) {
  const Icon = good ? CheckCircle2 : Ban;
  return (
    <div className={`rounded-xl border p-4 ${good ? "border-green-200 bg-green-50/60" : "border-red-200 bg-red-50/60"} print:bg-transparent`}>
      <p className={`font-syne font-bold ${good ? "text-green-800" : "text-red-800"}`}>{title}</p>
      <ul className="mt-2 space-y-2">
        {items.map((x, i) => (
          <li key={i} className="flex gap-2 font-dm text-sm text-[#0D1B2A]">
            <Icon size={16} className={`shrink-0 mt-0.5 ${good ? "text-green-700" : "text-red-700"}`} aria-hidden />
            <span>{x}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PreviewView({ preview, t, orgName }: { preview: PolicyPreview; t: T; orgName: string }) {
  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#D2DCE8] rounded-2xl p-5 sm:p-7">
        <h2 className="font-syne font-bold text-xl text-[#0D1B2A]">{t("tools.policy.k.rules")}</h2>
        <p className="font-dm text-sm text-[#7A8FA6] mt-1 break-words">{t("tools.policy.k.rulesSub", { org: orgName })}</p>
        <ol className="mt-4 space-y-3">
          {preview.rules.map((r, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0D1B2A] font-syne text-sm font-bold text-white">{i + 1}</span>
              <span className="font-dm text-[15px] leading-relaxed text-[#0D1B2A] pt-0.5 min-w-0 break-words">{r}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-white border border-[#D2DCE8] rounded-2xl p-5 sm:p-7">
        <h2 className="font-syne font-bold text-xl text-[#0D1B2A]">{t("tools.policy.k.toc")}</h2>
        <ol className="mt-3 space-y-1.5 list-decimal pl-6 font-dm text-sm text-[#3A4A5C] marker:text-[#7A8FA6]">
          {preview.toc.map((x, i) => <li key={i} className="break-words">{x}</li>)}
        </ol>
      </section>

      <section className="bg-white border border-[#D2DCE8] rounded-2xl p-5 sm:p-7">
        <h2 className="font-syne font-bold text-xl text-[#0D1B2A]">{t("tools.policy.k.guideSample")}</h2>
        <div className="mt-4 grid sm:grid-cols-2 gap-4">
          <DoList title={t("tools.policy.k.do")} items={preview.guide.do} good />
          <DoList title={t("tools.policy.k.dont")} items={preview.guide.dont} />
        </div>
      </section>
    </div>
  );
}
