import Link from "next/link";
import { Building2, Inbox, UsersRound, CalendarCheck } from "lucide-react";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import prisma from "@/lib/prisma";
import { Badge, Card, Notice, PageHeader, StatCard, type BadgeTone } from "@/components/admin/ui";
import { listInquiries, inquiryRef } from "@/lib/learn/orgs/inquiries";
import { listOrganizations } from "@/lib/learn/orgs/deals";
import { orgActive, ORG_TYPE_LABEL } from "@/lib/learn/orgs/config";
import { TEAM_TRACKS } from "@/lib/learn/team/tracks";
import { LEARN_TABS } from "../tabs";
import { CreateOrgForm, InquiryActions, type InquiryPrefill } from "./OrgsAdmin";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, BadgeTone> = { new: "warn", meeting: "info", proposal: "info", won: "success", lost: "neutral" };
const day = (d: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : "–");

// Admin > AI Academy > Organizations: requests from /learning-box/organizations
// and the deals made from them (lib/learn/orgs).
export default async function OrganizationsAdminPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  await requireAdminPage();
  const { from } = await searchParams;
  let error: string | null = null;
  const [inquiries, orgs, tracks] = await Promise.all([
    listInquiries().catch((e) => ((error = String(e)), [])),
    listOrganizations().catch((e) => ((error = String(e)), [])),
    prisma.learnTrack.findMany({ where: TEAM_TRACKS, orderBy: { sortOrder: "asc" }, select: { id: true, title: true } }),
  ]);
  const title = new Map(tracks.map((t) => [t.id, t.title]));
  const src = from ? inquiries.find((i) => i.id === from) : undefined;
  const prefill: InquiryPrefill | null = src
    ? { id: src.id, orgName: src.orgName, orgType: src.orgType, location: [src.city, src.country].filter(Boolean).join(", "), contactName: src.contactName, email: src.email }
    : null;
  const open = inquiries.filter((i) => i.status === "new" || i.status === "meeting" || i.status === "proposal");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organizations"
        subtitle="Governments, NGOs, schools and companies: requests for a custom package, and the deals that give their members ARFA programs."
        breadcrumb={[{ label: "ARFA · AI Academy", href: "/admin_pro/learn" }, { label: "Organizations" }]}
        tabs={LEARN_TABS}
        activeTab="/admin_pro/learn/organizations"
        className="mb-0"
      />
      {error && <Notice tone="warn" title="Some data could not load">{error}</Notice>}

      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open requests" value={open.length} icon={Inbox} tone="navy" />
        <StatCard label="Meetings booked" value={inquiries.filter((i) => i.status === "meeting").length} icon={CalendarCheck} />
        <StatCard label="Organizations" value={orgs.length} icon={Building2} tone="success" />
        <StatCard label="Members learning" value={orgs.reduce((n, o) => n + o.active, 0)} icon={UsersRound} />
      </div>

      <div id="inquiries" className="scroll-mt-24">
        <Card title="Requests" subtitle="From the form at /learning-box/organizations. Each one also emails sales@. Book a meeting, then make the deal." padded={false}>
          {inquiries.length === 0 ? (
            <p className="p-5 font-dm text-[13.5px] text-[var(--a-ink-3)]">No requests yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--a-border)]" data-testid="inquiries">
              {inquiries.map((i) => (
                <li key={i.id} className="p-4 sm:p-5" data-testid="inquiry">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-dm text-[15px] font-semibold text-[var(--a-ink)]">
                        {i.orgName} <span className="font-normal text-[var(--a-ink-3)]">· {ORG_TYPE_LABEL[i.orgType] ?? i.orgType} · {i.members} members</span>
                      </p>
                      <p className="break-words font-dm text-[13px] text-[var(--a-ink-2)]">
                        {[i.city, i.country].filter(Boolean).join(", ")} · {i.contactName}
                        {i.contactRole ? `, ${i.contactRole}` : ""} · <a className="text-[var(--a-blue)] hover:underline" href={`mailto:${i.email}`}>{i.email}</a>
                        {i.phone ? ` · ${i.phone}` : ""}
                        {i.website ? ` · ${i.website}` : ""}
                      </p>
                      <p className="font-dm text-[12px] text-[var(--a-ink-3)]">{inquiryRef(i.id)} · received {day(i.createdAt)}</p>
                    </div>
                    <Badge tone={STATUS_TONE[i.status] ?? "neutral"}>{i.status}</Badge>
                  </div>
                  {i.goals && <p className="mt-2 whitespace-pre-line rounded-[var(--a-radius-control)] bg-[var(--a-surface-2)] p-3 font-dm text-[13px] text-[var(--a-ink)]">{i.goals}</p>}
                  <div className="mt-3 flex flex-wrap gap-3 font-dm text-[13px] font-semibold">
                    <a
                      className="text-[var(--a-blue)] hover:underline"
                      href={`mailto:${i.email}?subject=${encodeURIComponent(`ARFA for ${i.orgName}: let's meet`)}&body=${encodeURIComponent(`Hello ${i.contactName.split(" ")[0]},\n\nThank you for your interest in ARFA for ${i.orgName}. Please pick a time that suits you for a short call: https://tiblogics.com/book\n\nBest regards,\nTIBLOGICS`)}`}
                      data-testid="inquiry-book"
                    >
                      Email a meeting invitation
                    </a>
                    {i.teamId ? (
                      <Link className="text-[var(--a-blue)] hover:underline" href={`/admin_pro/learn/organizations/${i.teamId}`}>Open the organization →</Link>
                    ) : (
                      <Link className="text-[var(--a-orange-text)] hover:underline" href={`/admin_pro/learn/organizations?from=${i.id}#create`} data-testid="inquiry-make-deal">Make the deal →</Link>
                    )}
                  </div>
                  <InquiryActions id={i.id} status={i.status} note={i.note} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Organizations" subtitle="Each one is a free team: its manager invites the members from their team page, and members open only the programs below." padded={false}>
        {orgs.length === 0 ? (
          <p className="p-5 font-dm text-[13.5px] text-[var(--a-ink-3)]">No organization yet. Make one below.</p>
        ) : (
          <ul className="divide-y divide-[var(--a-border)]" data-testid="orgs">
            {orgs.map((o) => (
              <li key={o.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5" data-testid="org-row">
                <div className="min-w-0">
                  <Link href={`/admin_pro/learn/organizations/${o.id}`} className="font-dm text-[15px] font-semibold text-[var(--a-blue)] hover:underline">{o.name}</Link>
                  <p className="break-words font-dm text-[13px] text-[var(--a-ink-2)]">
                    {ORG_TYPE_LABEL[o.org.orgType]}
                    {o.org.location ? ` · ${o.org.location}` : ""} · Manager {o.manager ? `${o.manager.name} (${o.manager.email})` : "–"}
                  </p>
                  <p className="font-dm text-[12.5px] text-[var(--a-ink-3)]">
                    Programs: {o.org.programs === "all" ? "all" : o.org.programs.map((id) => title.get(id) ?? id).join(", ")} · until {o.org.until ? day(o.org.until) : "no end"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2 font-dm text-[13px] text-[var(--a-ink-2)]">
                  <span>{o.active} active · {o.used}/{o.seats} seats</span>
                  {!orgActive(o.org) && <Badge tone="neutral">ended</Badge>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div id="create" className="scroll-mt-24">
        <Card title="Make a deal" subtitle="After the meeting: the organization, its programs and seats, and its manager. The manager gets a welcome email with a link to their team page.">
          <CreateOrgForm key={prefill?.id ?? "new"} tracks={tracks} prefill={prefill} />
        </Card>
      </div>
    </div>
  );
}
