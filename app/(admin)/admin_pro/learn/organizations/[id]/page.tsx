import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "../../../_lib/admin-page-auth";
import prisma from "@/lib/prisma";
import { Badge, Card, PageHeader, StatCard } from "@/components/admin/ui";
import { orgActive, ORG_TYPE_LABEL, readOrg } from "@/lib/learn/orgs/config";
import { teamReport } from "@/lib/learn/team/report";
import { TEAM_TRACKS } from "@/lib/learn/team/tracks";
import { ensureTeamTables } from "@/lib/learn/team/db";
import { LEARN_TABS } from "../../tabs";
import { OrgEditForm } from "../OrgsAdmin";

export const dynamic = "force-dynamic";

const day = (d: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : "–");

// One organization: its deal, and its members' progress (the same report its
// manager sees on their team page).
export default async function OrganizationAdminDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) notFound();
  await ensureTeamTables();
  const team = await prisma.team.findUnique({ where: { id } });
  const org = readOrg(team?.settings);
  if (!team || !org) notFound();
  const [report, manager, tracks] = await Promise.all([
    teamReport(team.id),
    prisma.student.findUnique({ where: { id: team.ownerStudentId }, select: { name: true, email: true, lastLoginAt: true } }),
    prisma.learnTrack.findMany({ where: TEAM_TRACKS, orderBy: { sortOrder: "asc" }, select: { id: true, title: true } }),
  ]);
  const members = report.members.filter((m) => m.status !== "removed");
  const active = members.filter((m) => m.status === "active");
  const certificates = members.reduce((n, m) => n + m.certificates, 0);
  const avg = active.length ? Math.round(active.reduce((n, m) => n + m.overallPercent, 0) / active.length) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={team.name}
        subtitle={`${ORG_TYPE_LABEL[org.orgType]}${org.location ? ` · ${org.location}` : ""} · Manager ${manager ? `${manager.name} (${manager.email})${manager.lastLoginAt ? "" : ", not signed in yet"}` : "–"}`}
        breadcrumb={[{ label: "ARFA · AI Academy", href: "/admin_pro/learn" }, { label: "Organizations", href: "/admin_pro/learn/organizations" }, { label: team.name }]}
        tabs={LEARN_TABS}
        activeTab="/admin_pro/learn/organizations"
        className="mb-0"
      />
      {!orgActive(org) && <Badge tone="neutral">Access ended on {day(org.until)}</Badge>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="org-stats">
        <StatCard label="Members active" value={`${active.length} of ${team.seats}`} />
        <StatCard label="Invitations pending" value={members.filter((m) => m.status === "invited" || m.status === "expired").length} />
        <StatCard label="Average progress" value={`${avg}%`} />
        <StatCard label="Certificates" value={certificates} />
      </div>

      <Card title="Members" subtitle="Progress across the programs each member started. The manager sees the same on their team page." padded={false}>
        {members.length === 0 ? (
          <p className="p-5 font-dm text-[13.5px] text-[var(--a-ink-3)]">No members yet: the manager invites them from their team page.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] font-dm text-[13px]" data-testid="org-members">
              <thead className="text-left text-[12px] text-[var(--a-ink-3)]">
                <tr>
                  <th className="px-4 py-2">Member</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Progress</th>
                  <th className="px-4 py-2">Programs started</th>
                  <th className="px-4 py-2">Certificates</th>
                  <th className="px-4 py-2">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--a-border)]">
                {members.map((m) => (
                  <tr key={m.memberId}>
                    <td className="px-4 py-2">
                      <span className="font-semibold text-[var(--a-ink)]">{m.name ?? m.invite?.name ?? "–"}</span>
                      <span className="block break-all text-[12px] text-[var(--a-ink-3)]">{m.email}{m.role !== "member" ? ` · ${m.role}` : ""}</span>
                    </td>
                    <td className="px-4 py-2">{m.status}</td>
                    <td className="px-4 py-2">{m.status === "active" ? `${m.overallPercent}%` : "–"}</td>
                    <td className="px-4 py-2">{m.tracksStarted}</td>
                    <td className="px-4 py-2">{m.certificates}</td>
                    <td className="px-4 py-2">{day(m.lastActiveAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="By program" padded={false}>
        <ul className="divide-y divide-[var(--a-border)]" data-testid="org-programs">
          {report.progressByTrack.map((p) => (
            <li key={p.trackId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 font-dm text-[13px]">
              <span className="font-semibold text-[var(--a-ink)]">{p.title}</span>
              <span className="text-[var(--a-ink-2)]">{p.started} started · {p.completed} completed · {p.avgPercent}% average</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="The deal" subtitle="Programs, seats and dates. Members lose access to a program you remove.">
        <OrgEditForm id={team.id} tracks={tracks} programs={org.programs} until={org.until} seats={team.seats} />
        <p className="mt-4 font-dm text-[12.5px] text-[var(--a-ink-3)]">
          Created {day(team.createdAt)}. <Link href={`/admin_pro/learn/teams/${team.id}`} className="text-[var(--a-blue)] hover:underline">Team settings (members, roles)</Link>
        </p>
      </Card>
    </div>
  );
}
