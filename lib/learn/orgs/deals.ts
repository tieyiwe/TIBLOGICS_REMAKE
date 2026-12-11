import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { isLocale } from "@/lib/i18n/config";
import { normEmail } from "@/lib/growth/outreach/normalize";
import { arfaMailer } from "@/lib/resend";
import { learnEmailEsc as esc, learnEmailP as p, learnEmailShell as shell, LEARN_SITE } from "@/lib/learn/emails";
import { translator } from "@/lib/learn/i18n";
import { ensureTeamTables } from "@/lib/learn/team/db";
import { TEAM_MAX_SEATS } from "@/lib/learn/team/config";
import { seatsUsed } from "@/lib/learn/team/service";
import { TEAM_TRACKS } from "@/lib/learn/team/tracks";
import { ORG_TYPES, readOrg, type OrgSettings, type OrgType } from "./config";
import { updateInquiry } from "./inquiries";

// Organization deals: a comped Team with an "org" block in its settings
// (lib/learn/orgs/config.ts). Staff create them in Admin > AI Academy >
// Organizations; the manager (the team owner) invites the members from their
// team page, and the members open only the programs of the deal.

export interface OrgDealInput {
  name: string;
  orgType: OrgType;
  location?: string | null;
  managerName: string;
  managerEmail: string;
  seats: number;
  /** "all", or the track ids. */
  programs: "all" | string[];
  until?: string | null;
  inquiryId?: string | null;
  locale?: string | null;
}

export class OrgError extends Error {}

/** Keeps only live team tracks (never the youth lanes): what an organization may be given. */
async function validPrograms(programs: "all" | string[]): Promise<"all" | string[]> {
  if (programs === "all") return "all";
  const ids = [...new Set(programs)].slice(0, 200);
  if (!ids.length) throw new OrgError("Choose at least one program, or all programs.");
  const live = await prisma.learnTrack.findMany({ where: { id: { in: ids }, ...TEAM_TRACKS }, select: { id: true } });
  if (live.length !== ids.length) throw new OrgError("Some programs are not live team tracks.");
  return ids;
}

function untilIso(v: string | null | undefined): string | null {
  if (!v) return null;
  const d = new Date(`${v.slice(0, 10)}T23:59:59.999Z`);
  if (Number.isNaN(d.getTime())) throw new OrgError("The end date is not valid.");
  return d.toISOString();
}

/** Creates the organization, its manager account if needed, and emails the manager. */
export async function createOrganization(input: OrgDealInput): Promise<{ id: string; newAccount: boolean }> {
  await ensureTeamTables();
  const email = normEmail(input.managerEmail);
  if (!email) throw new OrgError("The manager email is not valid.");
  const seats = Math.max(1, Math.min(TEAM_MAX_SEATS, Math.floor(input.seats)));
  const programs = await validPrograms(input.programs);
  const locale = isLocale(input.locale) ? input.locale : "en";
  const org: OrgSettings = {
    kind: "organization",
    orgType: (ORG_TYPES as readonly string[]).includes(input.orgType) ? input.orgType : "other",
    location: input.location?.trim().slice(0, 120) || null,
    programs,
    until: untilIso(input.until),
    inquiryId: input.inquiryId?.slice(0, 64) || null,
  };

  let manager = await prisma.student.findUnique({ where: { email }, select: { id: true, email: true, name: true, lastLoginAt: true } });
  let newAccount = false;
  if (!manager) {
    manager = await prisma.student.create({
      data: { email, name: input.managerName.trim().slice(0, 120) || email.split("@")[0], locale, passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 12) },
      select: { id: true, email: true, name: true, lastLoginAt: true },
    });
    newAccount = true;
  }

  const team = await prisma.team.create({
    data: { name: input.name.trim().slice(0, 80), ownerStudentId: manager.id, seats, status: "comped", comped: true, settings: { org } as object },
  });
  await prisma.teamMember.upsert({
    where: { teamId_email: { teamId: team.id, email } },
    create: { teamId: team.id, email, studentId: manager.id, role: "owner", status: "active", joinedAt: new Date() },
    update: {},
  });
  if (org.inquiryId) await updateInquiry(org.inquiryId, { status: "won", teamId: team.id }).catch(() => {});
  await sendManagerWelcome(team.id).catch((err) => console.error("[orgs] manager welcome", err instanceof Error ? err.message : err));
  return { id: team.id, newAccount };
}

/** Programs, dates, details and seats. The org block is rewritten under the team row lock. */
export async function updateOrganization(
  id: string,
  p: { name?: string; orgType?: OrgType; location?: string | null; programs?: "all" | string[]; until?: string | null; seats?: number },
): Promise<void> {
  await ensureTeamTables();
  const programs = p.programs !== undefined ? await validPrograms(p.programs) : undefined;
  const until = p.until !== undefined ? untilIso(p.until) : undefined;
  if (p.seats != null) {
    const used = await seatsUsed(id);
    if (p.seats < used) throw new OrgError(`${used} seats are in use (members and open invitations).`);
  }
  await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ settings: unknown }>>`SELECT "settings" FROM "Team" WHERE "id" = ${id} FOR UPDATE`;
    if (!rows.length) throw new OrgError("Not found");
    const raw = (rows[0].settings && typeof rows[0].settings === "object" ? rows[0].settings : {}) as Record<string, unknown>;
    const org = readOrg(raw);
    if (!org) throw new OrgError("This team is not an organization.");
    const next: OrgSettings = {
      ...org,
      ...(p.orgType && (ORG_TYPES as readonly string[]).includes(p.orgType) ? { orgType: p.orgType } : {}),
      ...(p.location !== undefined ? { location: p.location?.trim().slice(0, 120) || null } : {}),
      ...(programs !== undefined ? { programs } : {}),
      ...(until !== undefined ? { until } : {}),
    };
    await tx.$executeRaw`UPDATE "Team" SET "settings" = ${JSON.stringify({ ...raw, org: next })}::jsonb,
      "name" = COALESCE(${p.name?.trim().slice(0, 80) || null}, "name"),
      "seats" = COALESCE(${p.seats != null ? Math.max(1, Math.min(TEAM_MAX_SEATS, Math.floor(p.seats))) : null}::int, "seats"),
      "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${id}`;
  });
}

export interface OrgListRow {
  id: string;
  name: string;
  org: OrgSettings;
  seats: number;
  used: number;
  active: number;
  manager: { name: string; email: string } | null;
  status: string;
  createdAt: Date;
}

/** Every organization, newest first. */
export async function listOrganizations(): Promise<OrgListRow[]> {
  await ensureTeamTables();
  const teams = await prisma.team.findMany({ where: { settings: { path: ["org", "kind"], equals: "organization" } }, orderBy: { createdAt: "desc" } });
  if (!teams.length) return [];
  const [members, owners] = await Promise.all([
    prisma.teamMember.findMany({ where: { teamId: { in: teams.map((t) => t.id) }, status: { in: ["active", "invited"] } }, select: { teamId: true, status: true } }),
    prisma.student.findMany({ where: { id: { in: teams.map((t) => t.ownerStudentId) } }, select: { id: true, name: true, email: true } }),
  ]);
  return teams.map((t) => ({
    id: t.id,
    name: t.name,
    org: readOrg(t.settings)!,
    seats: t.seats,
    used: members.filter((m) => m.teamId === t.id).length,
    active: members.filter((m) => m.teamId === t.id && m.status === "active").length,
    manager: owners.find((o) => o.id === t.ownerStudentId) ?? null,
    status: t.status,
    createdAt: t.createdAt,
  }));
}

/** The manager's welcome: what the deal includes and how to invite the members. */
export async function sendManagerWelcome(teamId: string): Promise<void> {
  const team = await prisma.team.findUnique({ where: { id: teamId } });
  const org = readOrg(team?.settings);
  if (!team || !org) throw new Error("not an organization");
  const manager = await prisma.student.findUnique({ where: { id: team.ownerStudentId }, select: { id: true, email: true, name: true, locale: true, lastLoginAt: true } });
  if (!manager) throw new Error("no manager");
  const t = translator(manager.locale);
  let href = `${LEARN_SITE}/learn/team`;
  let cta = t("learn.org.welcome.ctaSignIn");
  if (!manager.lastLoginAt) {
    // A new account sets its password first (7 days, the reset flow).
    const token = randomBytes(32).toString("base64url");
    await prisma.student.update({
      where: { id: manager.id },
      data: { resetToken: createHash("sha256").update(token).digest("hex"), resetTokenExpires: new Date(Date.now() + 7 * 86_400_000) },
    });
    href = `${LEARN_SITE}/learn/reset?token=${encodeURIComponent(token)}`;
    cta = t("learn.org.welcome.ctaNew");
  }
  const programs =
    org.programs === "all"
      ? t("learn.org.welcome.allPrograms")
      : (await prisma.learnTrack.findMany({ where: { id: { in: org.programs } }, orderBy: { sortOrder: "asc" }, select: { title: true } })).map((x) => esc(x.title)).join(", ");
  const body =
    p(t("learn.org.welcome.hello", { name: esc(manager.name.split(/\s+/)[0] ?? manager.name) })) +
    p(t("learn.org.welcome.p1", { org: esc(team.name) })) +
    `<ul style="font-size:14px;color:#5b6b72;line-height:1.7;margin:0 0 14px;padding-left:20px;">
      <li>${t("learn.org.welcome.programs", { programs })}</li>
      <li>${t("learn.org.welcome.seats", { n: String(team.seats) })}</li>
      ${org.until ? `<li>${t("learn.org.welcome.until", { date: new Intl.DateTimeFormat(manager.locale || "en", { dateStyle: "long" }).format(new Date(org.until)) })}</li>` : ""}
    </ul>` +
    p(t("learn.org.welcome.p2")) +
    p(t("learn.org.welcome.p3"));
  await arfaMailer.emails.send({
    to: manager.email,
    subject: t("learn.org.welcome.subject", { org: team.name }),
    html: shell(t, t("learn.org.welcome.title", { org: esc(team.name) }), body, { href, label: `${cta} →` }),
  });
}
