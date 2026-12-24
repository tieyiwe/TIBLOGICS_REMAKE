import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GraduationCap, Loader2, ShieldCheck } from "lucide-react";
import { translatorFor } from "@/lib/i18n/server";
import { findPolicyByToken } from "@/lib/policy/access";
import { formatMoney, MAX_ATTEMPTS, policyPrice } from "@/lib/policy/config";
import { DocumentSchema, GuideSchema, QuizSchema, type PolicyPreview } from "@/lib/policy/kit";
import { needsResume, startPolicyGeneration } from "@/lib/policy/generate";
import { policyAsText } from "@/lib/policy/text";
import { GuideCard, PolicyView, PreviewView } from "@/components/policy/KitDocument";
import PolicyQuiz from "@/components/policy/PolicyQuiz";
import { AutoRefresh, CheckoutButton, CopyLinkButton, CopyTextButton, PrintButton, RetryButton } from "@/components/policy/KitControls";

// The organisation's AI policy kit: the free preview, then (after payment)
// the written policy, quiz and staff guide. The URL is the credential: kept
// out of search engines and out of the Referer header. The whole page is in
// the kit's language, whatever the site's language.
export const metadata: Metadata = {
  title: "AI Policy Kit",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

const PRINT_CSS = `
@page { margin: 14mm; }
@media print {
  html, body { background: #fff !important; }
  .policy-doc h2 { break-after: avoid; }
  a[href]::after { content: none !important; }
}`;

export default async function PolicyKitPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ paid?: string; canceled?: string }>;
}) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  let row = await findPolicyByToken(token);
  if (!row) notFound();

  // A paid kit whose writing never started, waited out a budget refusal, or
  // got stuck: start it again from here (bounded by MAX_ATTEMPTS).
  if (needsResume(row)) {
    const outcome = await startPolicyGeneration(row.id, token).catch(() => null);
    if (outcome === "started") row = { ...row, status: "generating" };
  }

  const locale = row.locale === "fr" ? "fr" : "en";
  const t = translatorFor(locale);
  const longDate = (d: Date) => d.toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", { month: "long", day: "numeric", year: "numeric" });
  const price = policyPrice();

  const doc = row.status === "ready" ? DocumentSchema.safeParse(row.document) : null;
  const quiz = row.status === "ready" ? QuizSchema.safeParse(row.quiz) : null;
  const guide = row.status === "ready" ? GuideSchema.safeParse(row.guide) : null;
  const ready = !!(doc?.success && quiz?.success && guide?.success);
  const preview = row.preview as unknown as PolicyPreview | null;
  const prepared = t("tools.policy.k.prepared", { org: row.orgName, date: longDate(row.readyAt ?? row.createdAt) });

  const textLabels = {
    prepared,
    never: t("tools.policy.k.table.never"),
    care: t("tools.policy.k.table.care"),
    fine: t("tools.policy.k.table.fine"),
    laws: t("tools.policy.k.laws"),
    notLegal: t("tools.policy.k.notLegal"),
    approved: t("tools.policy.k.sign.approved"),
    name: t("tools.policy.k.sign.name"),
    role: t("tools.policy.k.sign.role"),
    signature: t("tools.policy.k.sign.signature"),
    date: t("tools.policy.k.sign.date"),
    staff: t("tools.policy.k.sign.staff"),
    staffLine: t("tools.policy.k.sign.staffLine"),
  };

  const writing = row.status === "paid" || row.status === "generating";
  const confirming = row.status === "preview" && sp.paid === "1";

  return (
    <div lang={locale} className="min-h-screen bg-[#F4F7FB] print:bg-white">
      <style>{PRINT_CSS}</style>
      <header className="bg-[#0D1B2A] print:hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <Link href="/" className="font-syne font-extrabold text-white tracking-wide min-w-0 truncate">
            TIB<span className="text-[#F47C20]">LOGICS</span>
            <span className="font-dm font-medium text-white/60 text-sm ml-2 hidden sm:inline">{t("tools.policy.name")}</span>
          </Link>
          {ready && <PrintButton label={t("tools.policy.k.print")} dark />}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6 print:p-0 print:max-w-none">
        {sp.canceled === "1" && row.status === "preview" && (
          <div className="rounded-2xl border border-[#D2DCE8] bg-white p-4 font-dm text-sm text-[#3A4A5C] print:hidden">{t("tools.policy.k.canceled")}</div>
        )}
        {confirming && (
          <div role="status" className="rounded-2xl border border-green-200 bg-green-50 p-4 font-dm text-sm text-green-800 flex gap-2 print:hidden">
            <Loader2 size={16} className="animate-spin shrink-0 mt-0.5" aria-hidden /> {t("tools.policy.k.confirming")}
            <AutoRefresh every={4000} />
          </div>
        )}

        {!ready && (
          <div className="print:hidden">
            <p className="font-dm text-xs font-semibold uppercase tracking-wider text-[#B8500A]">
              {row.status === "preview" ? t("tools.policy.k.preview.tag") : t("tools.policy.k.title")}
            </p>
            <h1 className="font-syne font-extrabold text-3xl text-[#0D1B2A] mt-1 break-words">{row.orgName}</h1>
            {row.status === "preview" && <p className="font-dm text-[15px] text-[#3A4A5C] mt-1">{t("tools.policy.k.preview.title")}</p>}
          </div>
        )}

        {writing && (
          <div className="bg-white border border-[#D2DCE8] rounded-2xl p-8 text-center font-dm text-sm text-[#3A4A5C] print:hidden" role="status">
            <Loader2 size={22} className="animate-spin inline text-[#B8500A]" aria-hidden />
            <p className="mt-3 font-semibold text-[#0D1B2A]">{t("tools.policy.k.writingTitle")}</p>
            <p className="mt-1">{t(row.status === "paid" && row.error ? "tools.policy.k.waitingBody" : "tools.policy.k.writingBody")}</p>
            <AutoRefresh />
          </div>
        )}

        {(row.status === "failed" || (row.status === "ready" && !ready)) && (
          <div className="bg-white border border-amber-200 rounded-2xl p-6 font-dm text-sm text-[#3A4A5C] print:hidden">
            <p className="font-semibold text-[#0D1B2A]">{t("tools.policy.k.failedTitle")}</p>
            {row.status === "failed" && row.attempts < MAX_ATTEMPTS ? (
              <>
                <p className="mt-1">{t("tools.policy.k.retryHint")}</p>
                <RetryButton token={token} label={t("tools.policy.k.tryAgain")} busyLabel={t("tools.policy.k.retrying")} fallback={t("tools.policy.api.network")} />
              </>
            ) : (
              <p className="mt-1">
                {t("tools.policy.k.notified")}{" "}
                <Link href="/contact" className="underline">{t("tools.policy.k.contact")}</Link>
              </p>
            )}
          </div>
        )}

        {row.status === "preview" && preview && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D2DCE8] bg-white px-4 py-2 print:hidden">
              <p className="font-dm text-xs text-[#7A8FA6] min-w-0 flex-1">{t("tools.policy.k.saveLink")}</p>
              <CopyLinkButton label={t("tools.policy.k.copyLink")} done={t("tools.policy.k.copied")} />
            </div>
            <PreviewView preview={preview} t={t} orgName={row.orgName} />
            <section className="rounded-2xl bg-[#0D1B2A] p-6 sm:p-8 text-white print:hidden" aria-labelledby="offer-title">
              <h2 id="offer-title" className="font-syne font-bold text-2xl">{t("tools.policy.k.offer.title")}</h2>
              <ul className="mt-4 space-y-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <li key={n} className="flex gap-2 font-dm text-sm text-white/85">
                    <ShieldCheck size={16} className="shrink-0 mt-0.5 text-[#F47C20]" aria-hidden />
                    <span className="min-w-0 break-words">{t(`tools.policy.k.offer.${n}`, { org: row.orgName, language: t(`tools.policy.k.lang.${locale}`) })}</span>
                  </li>
                ))}
              </ul>
              {price ? (
                <div className="mt-6">
                  <CheckoutButton token={token} label={t("tools.policy.k.offer.button", { price: formatMoney(price, locale === "fr" ? "fr-FR" : "en-US") })} fallback={t("tools.policy.api.network")} />
                  <p className="mt-3 font-dm text-xs text-white/60 break-words">{t("tools.policy.k.offer.note", { email: row.email ?? "" })}</p>
                </div>
              ) : (
                <p className="mt-6 font-dm text-sm text-white/70">{t("tools.policy.k.offer.off")}</p>
              )}
            </section>
          </>
        )}

        {ready && doc?.success && quiz?.success && guide?.success && (
          <>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <nav aria-label={t("tools.policy.k.contents")} className="flex flex-wrap gap-1.5 mr-auto">
                {(["policy", "quiz", "guide"] as const).map((k) => (
                  <a key={k} href={`#kit-${k}`} className="rounded-full border border-[#D2DCE8] bg-white px-3.5 py-2 font-dm text-sm text-[#0D1B2A] hover:border-[#2251A3]">
                    {t(`tools.policy.k.nav.${k}`)}
                  </a>
                ))}
              </nav>
              <PrintButton label={t("tools.policy.k.print")} />
              <CopyTextButton
                text={policyAsText(doc.data, textLabels)}
                label={t("tools.policy.k.copyText")}
                done={t("tools.policy.k.copiedText")}
                failed={t("tools.policy.k.copyFailed")}
              />
            </div>

            <div id="kit-policy" className="scroll-mt-4">
              <PolicyView doc={doc.data} t={t} prepared={prepared} />
            </div>

            <section id="kit-quiz" className="scroll-mt-4 break-before-page" aria-labelledby="quiz-title">
              <h2 id="quiz-title" className="font-syne font-bold text-2xl text-[#0D1B2A]">{t("tools.policy.k.quiz.title")}</h2>
              <p className="font-dm text-sm text-[#7A8FA6] mt-1 mb-4 print:hidden">{t("tools.policy.k.quiz.intro")}</p>
              <PolicyQuiz
                items={quiz.data}
                labels={{
                  q: t("tools.policy.k.quiz.q"),
                  right: t("tools.policy.k.quiz.right"),
                  wrong: t("tools.policy.k.quiz.wrong"),
                  score: t("tools.policy.k.quiz.score"),
                  reset: t("tools.policy.k.quiz.reset"),
                  key: t("tools.policy.k.quiz.key"),
                }}
              />
            </section>

            <section id="kit-guide" className="scroll-mt-4 break-before-page" aria-labelledby="guide-title">
              <h2 id="guide-title" className="font-syne font-bold text-2xl text-[#0D1B2A] print:sr-only">{t("tools.policy.k.guide.title")}</h2>
              <p className="font-dm text-sm text-[#7A8FA6] mt-1 mb-4 print:hidden">{t("tools.policy.k.guide.hint")}</p>
              <GuideCard guide={guide.data} t={t} orgName={row.orgName} />
            </section>

            <section className="rounded-2xl bg-[#0D1B2A] p-6 text-white print:hidden" aria-labelledby="arfa-title">
              <h2 id="arfa-title" className="font-syne font-bold text-lg flex items-center gap-2">
                <GraduationCap size={20} className="text-[#F47C20]" aria-hidden /> {t("tools.policy.k.arfa.title")}
              </h2>
              <p className="font-dm text-sm text-white/75 mt-1">{t("tools.policy.k.arfa.body")}</p>
              <Link href="/arfa" className="btn-accent mt-4 inline-flex">{t("tools.policy.k.arfa.button")}</Link>
            </section>
          </>
        )}

        <p className="font-dm text-xs text-[#7A8FA6] print:hidden">
          {t("tools.policy.k.private")}{" "}
          <Link href="/tools/ai-policy" className="underline">{t("tools.policy.k.newKit")}</Link>
        </p>
      </main>
    </div>
  );
}
