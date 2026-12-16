import Link from "next/link";
import { Activity, AlertTriangle, DollarSign, Eye } from "lucide-react";
import { Badge, DataTable, EmptyState, Notice, PageHeader, StatCard, type BadgeTone } from "@/components/admin/ui";
import prisma from "@/lib/prisma";
import { requireAdminPage } from "../_lib/admin-page-auth";
import { ensureAnswersTables } from "@/lib/answers/db";
import { formatMoney } from "@/lib/blueprint/config";
import { chatGptEnabled, freeDailyCap, reportPriceCents } from "@/lib/answers/config";
import type { StoredSummary } from "@/lib/answers/types";

// AI Answer Tracker checks: free checks and paid full reports. Private links
// are not shown (only their hashes are stored); "View" opens the same result
// here, for staff.
export const dynamic = "force-dynamic";

const STATUS: Record<string, BadgeTone> = {
  done: "success",
  running: "info",
  queued: "info",
  paid: "info",
  draft: "neutral",
  failed: "danger",
};

const when = (d: Date | null | undefined) =>
  d ? d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";

export default async function AiAnswersAdminPage({ searchParams }: { searchParams: Promise<{ drafts?: string }> }) {
  await requireAdminPage();
  await ensureAnswersTables();
  const sp = await searchParams;
  const showDrafts = sp.drafts === "1";
  const dayAgo = new Date(Date.now() - 86_400_000);
  const [rows, freeToday, paid] = await Promise.all([
    prisma.answerCheck.findMany({
      where: showDrafts ? {} : { status: { not: "draft" } },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        id: true, createdAt: true, kind: true, status: true, error: true, attempts: true, business: true, location: true,
        category: true, summary: true, amountPaid: true, paidAt: true, email: true, parentId: true, locale: true,
      },
    }),
    prisma.answerCheck.count({ where: { kind: "free", parentId: null, createdAt: { gte: dayAgo } } }),
    prisma.answerCheck.aggregate({ where: { kind: "full", paidAt: { not: null } }, _sum: { amountPaid: true }, _count: true }),
  ]);
  const failed = rows.filter((r) => r.status === "failed").length;
  const cap = freeDailyCap();
  type Row = (typeof rows)[number];

  return (
    <div className="space-y-6">
      <PageHeader title="AI answers" subtitle="What ChatGPT and Claude answer when customers ask for a business: free checks and paid full reports." className="mb-0" />
      {!chatGptEnabled() && (
        <Notice tone="info" title="Claude only">
          Set <code>OPENAI_API_KEY</code> in Replit Secrets and republish to check ChatGPT too.
        </Notice>
      )}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Free checks, last 24 h" value={`${freeToday} / ${cap}`} icon={Activity} tone="navy" />
        <StatCard label="Full reports sold" value={paid._count} icon={Eye} tone="orange" />
        <StatCard label="Revenue" value={formatMoney(paid._sum.amountPaid ?? 0)} icon={DollarSign} tone="success" />
        <StatCard label="Failed" value={failed} icon={AlertTriangle} tone={failed > 0 ? "danger" : "default"} />
      </div>
      <p className="text-[12.5px] text-[var(--a-ink-3)]">
        Full report price {formatMoney(reportPriceCents())}. {showDrafts ? <Link href="/admin_pro/ai-answers" className="text-[var(--a-blue)] hover:underline">Hide unpaid drafts</Link> : <Link href="/admin_pro/ai-answers?drafts=1" className="text-[var(--a-blue)] hover:underline">Show unpaid drafts</Link>}
      </p>

      <DataTable<Row>
        caption="AI answer checks"
        rows={rows}
        rowKey={(r) => r.id}
        empty={<EmptyState icon={Activity} title="No checks yet" body="Checks from /tools/ai-answers show up here." />}
        columns={[
          {
            key: "business",
            header: "Business",
            primary: true,
            render: (r) => (
              <div className="min-w-0">
                <p className="font-medium text-[var(--a-ink)]">{r.business}</p>
                <p className="text-[12px] text-[var(--a-ink-3)]">
                  {r.category} · {r.location}
                </p>
                {r.email && (
                  <a href={`mailto:${r.email}`} className="text-[12px] text-[var(--a-blue)] hover:underline">
                    {r.email}
                  </a>
                )}
              </div>
            ),
          },
          { key: "date", header: "Date", render: (r) => <span className="whitespace-nowrap text-[12.5px] tabular-nums">{when(r.createdAt)}</span> },
          {
            key: "kind",
            header: "Kind",
            render: (r) => (
              <span className="text-[12.5px]">
                {r.kind === "full" ? "Full report" : r.parentId ? "Free (reused)" : "Free"} · {r.locale.toUpperCase()}
              </span>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (r) => (
              <div>
                <Badge tone={STATUS[r.status] ?? "neutral"} dot className="capitalize">
                  {r.status}
                </Badge>
                {r.error && (
                  <p className="mt-1 max-w-[220px] text-[12px] text-[var(--a-danger)]">
                    {r.error === "budget" ? "AI budget reached" : r.error} (attempt {r.attempts})
                  </p>
                )}
              </div>
            ),
          },
          {
            key: "visibility",
            header: "Visibility",
            render: (r) => {
              const v = r.summary as StoredSummary | null;
              if (!v || typeof v.checked !== "number") return <span className="text-[var(--a-ink-3)]">–</span>;
              return <span className="text-[12.5px] font-semibold tabular-nums text-[var(--a-ink)]">{v.named} / {v.checked}</span>;
            },
          },
          {
            key: "paid",
            header: "Paid",
            render: (r) => (r.amountPaid ? <span className="text-[12.5px] font-semibold tabular-nums">{formatMoney(r.amountPaid)}</span> : <span className="text-[var(--a-ink-3)]">–</span>),
          },
          {
            key: "view",
            header: <span className="sr-only">Result</span>,
            align: "right",
            render: (r) => (
              <Link href={`/admin_pro/ai-answers/${r.id}`} className="text-[12.5px] font-semibold text-[var(--a-blue)] hover:underline">
                View
              </Link>
            ),
          },
        ]}
      />
    </div>
  );
}
