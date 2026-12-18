import Link from "next/link";
import { FileText, DollarSign, Eye, AlertTriangle } from "lucide-react";
import { Badge, DataTable, EmptyState, Notice, PageHeader, StatCard, type BadgeTone } from "@/components/admin/ui";
import prisma from "@/lib/prisma";
import { requireAdminPage } from "../_lib/admin-page-auth";
import { ensurePolicyTables } from "@/lib/policy/db";
import { formatMoney, MAX_ATTEMPTS, policyPrice } from "@/lib/policy/config";
import PolicyActions from "./PolicyActions";

// AI Policy & Team Readiness Kits: free previews and paid kits. Private links
// are not shown (only their hashes are stored); "Open" shows the kit here.
export const dynamic = "force-dynamic";

const STATUS: Record<string, BadgeTone> = {
  ready: "success",
  paid: "info",
  generating: "info",
  failed: "danger",
  preview: "neutral",
};

const TYPE: Record<string, string> = {
  business: "Business", school: "School / training", ngo: "NGO / charity", health: "Clinic / health", public: "Public body", other: "Other",
};

const day = (d: Date | null | undefined) =>
  d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

export default async function AiPolicyAdminPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireAdminPage();
  await ensurePolicyTables();
  const show = (await searchParams).show === "all" ? "all" : "paid";
  const price = policyPrice();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [rows, previews30, paidCount, revenue] = await Promise.all([
    prisma.aiPolicy.findMany({
      where: show === "all" ? {} : { status: { not: "preview" } },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        id: true, createdAt: true, orgName: true, email: true, locale: true, status: true, answers: true,
        amountPaid: true, paidAt: true, error: true, attempts: true, generationStartedAt: true, emailedAt: true,
      },
    }),
    prisma.aiPolicy.count({ where: { createdAt: { gte: since } } }),
    prisma.aiPolicy.count({ where: { status: { not: "preview" } } }),
    prisma.aiPolicy.aggregate({ _sum: { amountPaid: true } }),
  ]);
  const attention = rows.filter((r) => r.status === "failed").length;
  type Row = (typeof rows)[number];
  const ans = (r: Row) => (r.answers ?? {}) as { orgType?: string; size?: string };

  return (
    <div className="space-y-6">
      <PageHeader title="AI policy kits" subtitle="Free previews and paid AI Policy & Team Readiness Kits." className="mb-0" />
      {!price && (
        <Notice tone="warn" title="Not on sale">
          <code>POLICY_PRICE_CENTS</code> is set to a value below 100, so checkout is off. Remove it (default $79) or set a price in cents, then republish.
        </Notice>
      )}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Previews (30 days)" value={previews30} icon={Eye} tone="navy" />
        <StatCard label="Kits sold" value={paidCount} icon={FileText} tone="orange" />
        <StatCard label="Revenue" value={formatMoney(revenue._sum.amountPaid ?? 0)} icon={DollarSign} tone="success" />
        <StatCard label="Need attention" value={attention} icon={AlertTriangle} tone={attention > 0 ? "danger" : "default"} />
      </div>

      <div className="flex gap-2 text-[13px]">
        <Link href="/admin_pro/ai-policy" className={`rounded-full border px-3 py-1.5 ${show === "paid" ? "border-[var(--a-ink)] font-semibold text-[var(--a-ink)]" : "border-[var(--a-line,#e5e7eb)] text-[var(--a-ink-3)]"}`}>Paid kits</Link>
        <Link href="/admin_pro/ai-policy?show=all" className={`rounded-full border px-3 py-1.5 ${show === "all" ? "border-[var(--a-ink)] font-semibold text-[var(--a-ink)]" : "border-[var(--a-line,#e5e7eb)] text-[var(--a-ink-3)]"}`}>All, with previews</Link>
      </div>

      <DataTable<Row>
        caption="AI policy kits"
        rows={rows}
        rowKey={(r) => r.id}
        empty={<EmptyState icon={FileText} title={show === "all" ? "No kits yet" : "No kits sold yet"} body="Kits show up here with their status and payment." />}
        columns={[
          {
            key: "date",
            header: "Date",
            render: (r) => <span className="text-[12.5px] tabular-nums text-[var(--a-ink-3)]">{day(r.createdAt)}</span>,
          },
          {
            key: "org",
            header: "Organisation",
            primary: true,
            render: (r) => (
              <div className="min-w-0">
                <p className="font-medium text-[var(--a-ink)] break-words">{r.orgName}</p>
                {r.email && (
                  <a href={`mailto:${r.email}`} className="text-[12px] text-[var(--a-blue)] hover:underline break-all">{r.email}</a>
                )}
              </div>
            ),
          },
          {
            key: "profile",
            header: "Type · size · language",
            render: (r) => (
              <p className="text-[12.5px] text-[var(--a-ink-2,inherit)]">
                {TYPE[ans(r).orgType ?? ""] ?? "—"} · {ans(r).size ?? "—"} · {r.locale.toUpperCase()}
              </p>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (r) => (
              <div>
                <Badge tone={STATUS[r.status] ?? "neutral"} dot className="capitalize">{r.status}</Badge>
                {(r.status === "failed" || (r.status === "paid" && r.error)) && (
                  <p className="mt-1 max-w-[240px] text-[12px] text-[var(--a-danger)]">
                    {r.error} (attempt {r.attempts} of {MAX_ATTEMPTS})
                  </p>
                )}
                {r.status === "ready" && !r.emailedAt && <p className="mt-1 text-[12px] text-[var(--a-ink-3)]">Email not sent yet</p>}
              </div>
            ),
          },
          {
            key: "paid",
            header: "Paid",
            render: (r) => (
              <div className="text-[12.5px] tabular-nums">
                <p className="font-semibold text-[var(--a-ink)]">{r.paidAt ? formatMoney(r.amountPaid) : "—"}</p>
                <p className="text-[var(--a-ink-3)]">{day(r.paidAt)}</p>
              </div>
            ),
          },
          {
            key: "actions",
            header: <span className="sr-only">Actions</span>,
            align: "right",
            render: (r) => {
              const stuck = r.status === "generating" && (!r.generationStartedAt || r.generationStartedAt.getTime() < Date.now() - 15 * 60_000);
              return <PolicyActions id={r.id} canRetry={r.status === "failed" || r.status === "paid" || stuck} />;
            },
          },
        ]}
      />
    </div>
  );
}
