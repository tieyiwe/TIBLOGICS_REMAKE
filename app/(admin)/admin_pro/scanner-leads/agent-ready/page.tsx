import Link from "next/link";
import { getServerSession } from "next-auth";
import { Bot, DollarSign, Globe, ShieldCheck, ExternalLink, Mail } from "lucide-react";
import MetricCard from "@/components/admin/MetricCard";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { canCyber } from "@/lib/cyber/access";
import { formatMoney } from "@/lib/blueprint/config";
import { ensureAgentReadyTables } from "@/lib/agent-ready/db";
import { freeFirstScan, helpEmail, helpPhone, kitCents, promoKitCents, promoLastDay, promoReportCents, promoRunning, regularKitCents, regularReportCents, reportCents, reuseHours, scanCents } from "@/lib/agent-ready/prices";
import AgentSettingsForm from "./AgentSettingsForm";
import { isOwnHost } from "@/lib/agent-ready/service";
import RowActions from "./RowActions";
import AdminScanTool from "./AdminScanTool";

// AI Agent Readiness: settings (prices, the free first scan, the reuse
// window), every check and sale, whether each purchase email went out, and
// actions (resend, give a report or kit, open the PDF). Viewing: scanner leads
// access (by path, lib/admin/access-map.ts); settings and actions: scanner
// leads "manage" (the API checks again).

export const dynamic = "force-dynamic";

const VERDICT: Record<string, { label: string; color: string }> = {
  ready: { label: "Ready", color: "#16a34a" },
  partial: { label: "Partly ready", color: "#F47C20" },
  notReady: { label: "Not ready", color: "#ef4444" },
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "paid", label: "Paid" },
  { key: "kit", label: "Fix kits" },
  { key: "undelivered", label: "Email not delivered" },
  { key: "free", label: "Free checks" },
] as const;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AgentReadyAdminPage({ searchParams }: Props) {
  const session = await requireAdminPage();
  const manage = canCyber(session ?? (await getServerSession(authOptions)));
  await ensureAgentReadyTables();
  const sp = await searchParams;
  const filter = (typeof sp.f === "string" && FILTERS.some((f) => f.key === sp.f) ? sp.f : "all") as (typeof FILTERS)[number]["key"];
  const where =
    filter === "paid" ? { amountPaid: { gt: 0 } }
    : filter === "kit" ? { tier: "kit" }
    : filter === "undelivered" ? { tier: { not: "free" }, staff: false, emailedAt: null, OR: [{ amountPaid: { gt: 0 } }, { grantedBy: { not: null } }] }
    : filter === "free" ? { tier: "free", amountPaid: 0 }
    : {};
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [rows, scans30, paid, revenue, undelivered] = await Promise.all([
    prisma.agentReadyScan.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true, token: true, createdAt: true, host: true, url: true, score: true, verdict: true, tier: true, email: true,
        amountPaid: true, paidAt: true, rescans: true, staff: true, scanSessionId: true, reusedFrom: true,
        emailedAt: true, emailError: true, grantedBy: true,
      },
    }),
    prisma.agentReadyScan.count({ where: { createdAt: { gte: since }, staff: false, reusedFrom: null } }),
    prisma.agentReadyScan.count({ where: { amountPaid: { gt: 0 } } }),
    prisma.agentReadyScan.aggregate({ _sum: { amountPaid: true }, where: { amountPaid: { gt: 0 } } }),
    prisma.agentReadyScan.count({ where: { tier: { not: "free" }, staff: false, emailedAt: null, OR: [{ amountPaid: { gt: 0 } }, { grantedBy: { not: null } }] } }),
  ]);
  const money = (c: number | null) => (c ? formatMoney(c) : "off sale");

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-syne text-2xl font-bold text-[var(--a-ink)]">AI Agent Readiness</h1>
          <p className="mt-1 font-dm text-sm text-[var(--a-ink-3)]">
            {freeFirstScan() ? "First scan of a site free" : "Every scan paid"}, new scans {money(scanCents())}, report {money(reportCents())}, fix kit{" "}
            {money(kitCents())}. The same site within {reuseHours()} h shows the last result again. Buyers who still need help are your best service leads.
          </p>
        </div>
        <Link href="/tools/ai-agent-ready" target="_blank" className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--a-blue)] px-4 py-2.5 font-dm text-sm font-semibold text-white">
          <ExternalLink size={16} aria-hidden /> Open the public page
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="New checks (30 days)" value={scans30} icon={Globe} />
        <MetricCard label="Paid (scans, reports, kits)" value={paid} icon={ShieldCheck} iconColor="#16a34a" />
        <MetricCard label="Revenue (less refunds)" value={formatMoney(revenue._sum.amountPaid ?? 0)} icon={DollarSign} iconColor="#F47C20" />
        <MetricCard label="Purchase emails not delivered" value={undelivered} icon={Mail} iconColor={undelivered ? "#ef4444" : "#16a34a"} />
      </div>

      {manage && <AdminScanTool />}

      {manage ? (
        <AgentSettingsForm
          initial={{
            // The holiday prices as set (reportCents() is what is charged now).
            reportCents: promoReportCents() ?? 0,
            kitCents: promoKitCents() ?? 0,
            scanCents: scanCents() ?? 0,
            reuseHours: reuseHours(),
            freeFirstScan: freeFirstScan(),
            helpEmail: helpEmail(),
            helpPhone: helpPhone(),
            regularReportCents: regularReportCents() ?? 0,
            regularKitCents: regularKitCents() ?? 0,
            promoLastDay: promoLastDay(),
            promoEndsLabel: (() => {
              const e = promoRunning();
              return e ? e.toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" }) + " New York" : null;
            })(),
          }}
        />
      ) : (
        <p className="font-dm text-xs text-[var(--a-ink-3)]">Prices and actions need Scanner leads: manage access.</p>
      )}

      <nav className="flex flex-wrap gap-2" aria-label="Filter">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "all" ? "?" : `?f=${f.key}`}
            className={`rounded-full border px-3 py-1.5 font-dm text-sm ${filter === f.key ? "border-[var(--a-blue)] bg-[var(--a-blue)] text-white" : "border-[var(--a-border)] text-[var(--a-ink-2)] hover:border-[var(--a-blue)]"}`}
          >
            {f.label}
            {f.key === "undelivered" && undelivered ? ` (${undelivered})` : ""}
          </Link>
        ))}
      </nav>

      <div className="overflow-x-auto rounded-2xl border border-[var(--a-border)] bg-[var(--a-surface)]">
        <table className="w-full min-w-[980px]" data-testid="agent-admin-table">
          <thead className="border-b border-[var(--a-border)]">
            <tr>
              {["Site", "Date", "Score", "Bought", "Email and delivery", ""].map((h) => (
                <th key={h} className="px-5 py-3 text-left font-dm text-[11px] font-semibold uppercase tracking-[.08em] text-[var(--a-ink-3)]">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--a-border)]">
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center font-dm text-sm text-[var(--a-ink-3)]">No checks here.</td>
              </tr>
            )}
            {rows.map((r) => {
              const v = VERDICT[r.verdict] ?? VERDICT.notReady;
              return (
                <tr key={r.id} data-testid="agent-admin-row" className="align-top">
                  <td className="px-5 py-3">
                    <p className="break-all font-dm text-sm font-medium text-[var(--a-ink)]">{r.host}</p>
                    <p className="break-all font-dm text-[11px] text-[var(--a-ink-3)]">
                      {r.url}
                      {r.staff ? " · staff check" : ""}
                      {r.reusedFrom ? " · recent result shown again" : ""}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 font-dm text-sm text-[var(--a-ink-3)]">{r.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                  <td className="whitespace-nowrap px-5 py-3 font-dm text-sm">
                    <span className="font-bold" style={{ color: v.color }}>{r.score}</span> <span className="text-[var(--a-ink-3)]">{v.label}</span>
                  </td>
                  <td className="px-5 py-3 font-dm text-sm">
                    {r.staff && r.grantedBy?.startsWith("admin scan:") ? (
                      <span className="rounded-full bg-[var(--a-info-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--a-info)]">Team kit (admin scan)</span>
                    ) : isOwnHost(r.host) && r.tier !== "free" && !r.grantedBy && r.amountPaid === 0 ? (
                      <span className="rounded-full bg-[var(--a-surface-2)] px-2 py-0.5 text-xs font-semibold text-[var(--a-ink-3)]">Showcase (our site)</span>
                    ) : r.tier !== "free" ? (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">
                        {r.tier === "kit" ? "Fix kit" : "Report"} · {r.grantedBy ? "given" : formatMoney(r.amountPaid)}
                      </span>
                    ) : r.scanSessionId ? (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">Paid scan · {formatMoney(r.amountPaid)}</span>
                    ) : (
                      <span className="text-[var(--a-ink-3)]">Free</span>
                    )}
                    {r.tier === "kit" && !r.staff && <p className="mt-0.5 text-[11px] text-[var(--a-ink-3)]">{r.rescans} re-scans used</p>}
                    {r.grantedBy && <p className="mt-0.5 break-all text-[11px] text-[var(--a-ink-3)]">given by {r.grantedBy}</p>}
                  </td>
                  <td className="px-5 py-3 font-dm text-sm">
                    {r.email ? <a href={`mailto:${r.email}`} className="break-all text-[var(--a-blue)] hover:underline">{r.email}</a> : <span className="text-[var(--a-ink-3)]">—</span>}
                    {r.tier !== "free" && !r.staff && (r.amountPaid > 0 || r.grantedBy) && (
                      <p className="mt-0.5 text-[11px]">
                        {r.emailedAt ? (
                          <span className="text-green-700">Delivered {r.emailedAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>
                        ) : r.emailError ? (
                          <span className="text-red-600" title={r.emailError}>Not delivered: {r.emailError.slice(0, 60)}</span>
                        ) : (
                          <span className="text-amber-700">Not sent yet</span>
                        )}
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-col items-start gap-1.5">
                      <Link href={`/tools/ai-agent-ready/r/${r.token}`} target="_blank" className="inline-flex items-center gap-1 whitespace-nowrap font-dm text-sm text-[var(--a-blue)] hover:underline">
                        Open report <ExternalLink size={13} aria-hidden />
                      </Link>
                      <a href={`/api/tools/agent-ready/${r.token}/pdf`} className="inline-flex items-center gap-1 whitespace-nowrap font-dm text-sm text-[var(--a-blue)] hover:underline">
                        PDF
                      </a>
                      {!r.staff && r.tier !== "free" && (r.amountPaid > 0 || r.grantedBy) && (
                        <Link href={`/admin_pro/scanner-leads/deliveries?ref=${r.id}`} className="inline-flex items-center gap-1 whitespace-nowrap font-dm text-sm text-[var(--a-blue)] hover:underline" data-testid="row-email-copies">
                          Email copies
                        </Link>
                      )}
                      {manage && !r.staff && !(isOwnHost(r.host) && r.amountPaid === 0 && !r.grantedBy && r.tier !== "free") && <RowActions id={r.id} tier={r.tier} email={r.email} />}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="font-dm text-xs text-[var(--a-ink-3)]">
        The home page figure on AI agents vs people is edited in{" "}
        <Link href="/admin_pro/blog/ai-traffic" className="text-[var(--a-blue)] hover:underline">AI Times &gt; AI vs Humans</Link>. Scheduled jobs and their frequency:{" "}
        <Link href="/admin_pro/settings/usage" className="text-[var(--a-blue)] hover:underline">Settings &gt; Hosting usage</Link>.
      </p>
    </div>
  );
}
