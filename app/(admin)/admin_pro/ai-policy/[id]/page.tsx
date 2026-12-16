import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import prisma from "@/lib/prisma";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import { ensurePolicyTables } from "@/lib/policy/db";
import { formatMoney } from "@/lib/policy/config";
import { DocumentSchema, GuideSchema, QuizSchema, type PolicyPreview } from "@/lib/policy/kit";
import { translatorFor } from "@/lib/i18n/server";
import { GuideCard, PolicyView, PreviewView } from "@/components/policy/KitDocument";
import PolicyActions from "../PolicyActions";

// One kit as staff see it: the answers, then the preview or the written kit
// (read-only; the quiz answers are listed). The customer's private link is
// never shown: only its hash is stored.
export const dynamic = "force-dynamic";

export default async function AiPolicyAdminDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await ensurePolicyTables();
  const row = await prisma.aiPolicy.findUnique({ where: { id } });
  if (!row) notFound();

  const t = translatorFor(row.locale === "fr" ? "fr" : "en");
  const doc = DocumentSchema.safeParse(row.document);
  const quiz = QuizSchema.safeParse(row.quiz);
  const guide = GuideSchema.safeParse(row.guide);
  const answers = (row.answers ?? {}) as Record<string, unknown>;
  const stuck = row.status === "generating" && (!row.generationStartedAt || row.generationStartedAt.getTime() < Date.now() - 15 * 60_000);
  const fmt = (v: unknown) => (Array.isArray(v) ? v.join(", ") || "—" : v == null || v === "" ? "—" : String(v));

  return (
    <div className="space-y-6">
      <Link href="/admin_pro/ai-policy" className="inline-flex items-center gap-1.5 text-[13px] text-[var(--a-blue)] hover:underline">
        <ArrowLeft size={14} aria-hidden /> All kits
      </Link>
      <PageHeader
        title={row.orgName}
        subtitle={`Created ${row.createdAt.toLocaleString("en-US")} · ${row.locale.toUpperCase()}${row.paidAt ? ` · paid ${formatMoney(row.amountPaid)}` : ""}`}
        actions={<PolicyActions id={row.id} canRetry={row.status === "failed" || row.status === "paid" || stuck} />}
        className="mb-0"
      />
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <Badge tone={row.status === "ready" ? "success" : row.status === "failed" ? "danger" : row.status === "preview" ? "neutral" : "info"} dot className="capitalize">{row.status}</Badge>
        <span className="text-[var(--a-ink-3)]">Attempts: {row.attempts}</span>
        {row.error && <span className="text-[var(--a-danger)]">{row.error}</span>}
        {row.status === "ready" && <span className="text-[var(--a-ink-3)]">{row.emailedAt ? `Emailed ${row.emailedAt.toLocaleString("en-US")}` : "Ready email not sent yet"}</span>}
      </div>

      <Card title="Answers">
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 text-[13px]">
          {["orgType", "size", "region", "tools", "otherTool", "data", "approver", "publicFacing", "disclosure", "locale", "email"].map((k) => (
            <div key={k} className="min-w-0">
              <dt className="text-[var(--a-ink-3)]">{k}</dt>
              <dd className="font-medium text-[var(--a-ink)] break-words">{fmt(answers[k])}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {row.status === "ready" && doc.success && quiz.success && guide.success ? (
        <div className="space-y-6">
          <PolicyView doc={doc.data} t={t} prepared={t("tools.policy.k.prepared", { org: row.orgName, date: (row.readyAt ?? row.createdAt).toLocaleDateString(row.locale === "fr" ? "fr-FR" : "en-US") })} />
          <Card title="Staff quiz">
            <ol className="space-y-4 text-[13px]">
              {quiz.data.map((q, i) => (
                <li key={i}>
                  <p className="font-semibold text-[var(--a-ink)]">{i + 1}. {q.question}</p>
                  <ul className="mt-1 space-y-0.5">
                    {q.options.map((o, j) => (
                      <li key={j} className={j === q.correct ? "font-semibold text-[var(--a-success)]" : "text-[var(--a-ink-3)]"}>
                        {"ABCD"[j]}. {o}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[var(--a-ink-3)]">{q.explanation}</p>
                </li>
              ))}
            </ol>
          </Card>
          <GuideCard guide={guide.data} t={t} orgName={row.orgName} />
        </div>
      ) : row.preview ? (
        <PreviewView preview={row.preview as unknown as PolicyPreview} t={t} orgName={row.orgName} />
      ) : null}
    </div>
  );
}
