import { parseSettings } from "@/lib/receptionist/knowledge";
import { Bot, Inbox, Radio, AlertTriangle } from "lucide-react";
import { Badge, DataTable, EmptyState, PageHeader, StatCard, type BadgeTone } from "@/components/admin/ui";
import prisma from "@/lib/prisma";
import { requireAdminPage } from "../_lib/admin-page-auth";
import { ensureReceptionistTables } from "@/lib/receptionist/db";
import { isLiveBot, monthKeyOf, monthlyMessageCap } from "@/lib/receptionist/config";
import OwnerLinkButton from "./OwnerLinkButton";

// Instant AI Receptionist: every assistant built, its plan and usage. Owner
// links are not shown (only their hashes are stored); an owner or admin can
// issue a new one, which stops the old one working.
export const dynamic = "force-dynamic";

const STATUS: Record<string, BadgeTone> = { ready: "success", building: "info", failed: "danger" };
const SUB: Record<string, BadgeTone> = { active: "success", trialing: "success", past_due: "warn", unpaid: "danger", canceled: "neutral" };

const day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** " (Sofia)" when the owner named it. */
const assistantOf = (settings: unknown) => {
  const { name } = parseSettings(settings);
  return name ? ` (${name})` : "";
};

export default async function ReceptionistAdminPage() {
  const session = await requireAdminPage();
  const canIssueLinks = !!(session.user?.isOwner || session.user?.isAdmin);
  await ensureReceptionistTables();
  const rows = await prisma.receptionistBot.findMany({
    orderBy: { createdAt: "desc" },
    take: 300,
    select: {
      id: true, createdAt: true, domain: true, website: true, businessName: true, settings: true, status: true, error: true, plan: true,
      subscriptionStatus: true, currentPeriodEnd: true, monthKey: true, monthMessages: true, demoMessages: true, ownerEmail: true,
      _count: { select: { leads: true } },
    },
  });
  const mk = monthKeyOf();
  const cap = monthlyMessageCap();
  const live = rows.filter((r) => isLiveBot(r)).length;
  const leads = rows.reduce((n, r) => n + r._count.leads, 0);
  const failed = rows.filter((r) => r.status === "failed").length;
  type Row = (typeof rows)[number];

  return (
    <div className="space-y-6">
      <PageHeader title="AI receptionists" subtitle="Assistants built from customers' websites: demo on our page, live on theirs by subscription." className="mb-0" />
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Assistants built" value={rows.length} icon={Bot} tone="navy" />
        <StatCard label="Live" value={live} icon={Radio} tone="success" />
        <StatCard label="Leads collected" value={leads} icon={Inbox} tone="orange" />
        <StatCard label="Failed builds" value={failed} icon={AlertTriangle} tone={failed > 0 ? "danger" : "default"} />
      </div>

      <DataTable<Row>
        caption="AI receptionists"
        rows={rows}
        rowKey={(r) => r.id}
        empty={<EmptyState icon={Bot} title="No assistants yet" body="Assistants built on /tools/ai-receptionist show up here." />}
        columns={[
          {
            key: "business",
            header: "Business",
            primary: true,
            render: (r) => (
              <div className="min-w-0">
                <p className="font-medium text-[var(--a-ink)]">{r.businessName || r.domain}{assistantOf(r.settings)}</p>
                <p className="text-[12px] text-[var(--a-ink-3)]">
                  <a href={r.website} target="_blank" rel="noopener noreferrer" className="text-[var(--a-blue)] hover:underline">
                    {r.domain}
                  </a>
                  {r.ownerEmail && (
                    <>
                      {" · "}
                      <a href={`mailto:${r.ownerEmail}`} className="text-[var(--a-blue)] hover:underline">
                        {r.ownerEmail}
                      </a>
                    </>
                  )}
                </p>
              </div>
            ),
          },
          { key: "date", header: "Built", render: (r) => <span className="text-[12.5px] tabular-nums">{day(r.createdAt)}</span> },
          {
            key: "status",
            header: "Status",
            render: (r) => (
              <div>
                <Badge tone={STATUS[r.status] ?? "neutral"} dot className="capitalize">
                  {r.status}
                </Badge>
                {r.error && <p className="mt-1 text-[12px] text-[var(--a-ink-3)]">{r.error}</p>}
              </div>
            ),
          },
          {
            key: "plan",
            header: "Plan",
            render: (r) => (
              <div className="space-y-1">
                <Badge tone={isLiveBot(r) ? "success" : "neutral"} className="capitalize">
                  {r.plan}
                </Badge>
                {r.subscriptionStatus && (
                  <p>
                    <Badge tone={SUB[r.subscriptionStatus] ?? "neutral"}>{r.subscriptionStatus}</Badge>
                  </p>
                )}
              </div>
            ),
          },
          {
            key: "usage",
            header: "Messages",
            render: (r) => (
              <div className="text-[12.5px] tabular-nums">
                <p className="font-semibold text-[var(--a-ink)]">
                  {r.monthKey === mk ? r.monthMessages : 0} / {cap} <span className="font-normal text-[var(--a-ink-3)]">this month</span>
                </p>
                <p className="text-[var(--a-ink-3)]">{r.demoMessages} demo</p>
              </div>
            ),
          },
          { key: "leads", header: "Leads", render: (r) => <span className="tabular-nums">{r._count.leads}</span> },
          {
            key: "owner",
            header: <span className="sr-only">Owner page</span>,
            align: "right",
            render: (r) => (canIssueLinks ? <OwnerLinkButton id={r.id} /> : null),
          },
        ]}
      />
    </div>
  );
}
