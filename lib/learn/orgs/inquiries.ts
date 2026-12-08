import { randomUUID } from "crypto";
import prisma from "@/lib/prisma";
import { isLocale } from "@/lib/i18n/config";
import { normEmail } from "@/lib/growth/outreach/normalize";
import { arfaMailer, sendSalesAlertEmail } from "@/lib/resend";
import { learnEmailEsc as esc, learnEmailP as p, learnEmailShell as shell, LEARN_SITE } from "@/lib/learn/emails";
import { translator } from "@/lib/learn/i18n";
import { cleanPhone } from "@/lib/learn/scholarship/applications";
import { ensureOrgTables } from "./db";
import { ORG_SIZES, ORG_TYPES, INQUIRY_STATUSES, type InquiryStatus, type OrgSize, type OrgType } from "./config";

// Inquiries from /learning-box/organizations: an organization asking for an
// ARFA program for its members. Staff follow up in Admin > AI Academy >
// Organizations (book a meeting, then make a deal: lib/learn/orgs/deals.ts).

export interface InquiryInput {
  orgName: string;
  orgType: OrgType;
  members: OrgSize;
  country: string;
  city?: string | null;
  contactName: string;
  contactRole?: string | null;
  email: string;
  phone?: string | null;
  website?: string | null;
  goals?: string | null;
  locale?: string | null;
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max) : "");
const opt = (v: unknown, max: number) => clean(v, max) || null;

export const inquiryRef = (id: string) => `ORG-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

/** Stores the inquiry and sends the two emails. The same address within a day is not stored twice. */
export async function submitInquiry(input: InquiryInput): Promise<{ reference: string }> {
  await ensureOrgTables();
  const email = normEmail(input.email);
  if (!email) throw new Error("invalid email");
  const locale = isLocale(input.locale) ? input.locale : "en";
  const row = {
    orgName: clean(input.orgName, 160),
    orgType: (ORG_TYPES as readonly string[]).includes(input.orgType) ? input.orgType : "other",
    members: (ORG_SIZES as readonly string[]).includes(input.members) ? input.members : ORG_SIZES[0],
    country: clean(input.country, 80),
    city: opt(input.city, 80),
    contactName: clean(input.contactName, 120),
    contactRole: opt(input.contactRole, 120),
    email,
    phone: input.phone ? cleanPhone(input.phone) : null,
    website: opt(input.website, 200),
    goals: opt(input.goals, 2000),
    locale,
  };
  const recent = await prisma.orgInquiry.findFirst({ where: { email, createdAt: { gte: new Date(Date.now() - 86_400_000) } }, select: { id: true } });
  if (recent) return { reference: inquiryRef(recent.id) };
  const id = randomUUID();
  await prisma.orgInquiry.create({ data: { id, ...row } });
  const reference = inquiryRef(id);
  await Promise.allSettled([
    sendInquiryReceived({ ...row, reference }),
    sendInquiryAlert({ ...row, id, reference }),
  ]).then((rs) => rs.forEach((r) => r.status === "rejected" && console.error("[orgs] inquiry email", r.reason instanceof Error ? r.reason.message : r.reason)));
  return { reference };
}

async function sendInquiryReceived(r: { email: string; contactName: string; orgName: string; locale: string; reference: string }) {
  const t = translator(r.locale);
  const first = esc(r.contactName.split(/\s+/)[0] ?? r.contactName);
  const body =
    p(t("learn.org.email.hello", { name: first })) +
    p(t("learn.org.email.p1", { org: esc(r.orgName) })) +
    p(t("learn.org.email.p2")) +
    p(t("learn.org.email.p3", { ref: r.reference }));
  await arfaMailer.emails.send({
    to: r.email,
    subject: t("learn.org.email.subject", { org: r.orgName }),
    html: shell(t, t("learn.org.email.title"), body, { href: `${LEARN_SITE}/book`, label: `${t("learn.org.email.cta")} →` }),
  });
}

async function sendInquiryAlert(r: InquiryInput & { id: string; reference: string }) {
  const row = (k: string, v: string | null | undefined) => `<tr><td style="padding:4px 12px 4px 0;font-size:13px;color:#5b6b72;vertical-align:top;">${k}</td><td style="padding:4px 0;font-size:14px;color:#131A1B;">${esc(v || "–")}</td></tr>`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;">
    <h2 style="color:#131A1B;">New ARFA organization inquiry: ${esc(r.orgName)}</h2>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      ${row("Reference", r.reference)}${row("Organization", r.orgName)}${row("Type", r.orgType)}${row("Members", r.members)}
      ${row("Location", [r.city, r.country].filter(Boolean).join(", "))}${row("Contact", `${r.contactName}${r.contactRole ? `, ${r.contactRole}` : ""}`)}
      ${row("Email", r.email)}${row("Phone", r.phone)}${row("Website", r.website)}
    </table>
    ${r.goals ? `<div style="margin:14px 0;padding:12px 16px;background:#F4F7FB;border-radius:8px;font-size:14px;line-height:1.7;white-space:pre-line;">${esc(r.goals)}</div>` : ""}
    <p><a href="${LEARN_SITE}/admin_pro/learn/organizations#inquiries" style="color:#2251A3;font-weight:bold;">Open in admin and book a meeting →</a></p>
  </div>`;
  await sendSalesAlertEmail(`ARFA organization inquiry: ${r.orgName} (${r.members} members)`, html);
}

export async function listInquiries(limit = 200) {
  await ensureOrgTables();
  return prisma.orgInquiry.findMany({ orderBy: { createdAt: "desc" }, take: limit });
}

export async function updateInquiry(id: string, p: { status?: InquiryStatus; note?: string | null; teamId?: string | null }): Promise<boolean> {
  await ensureOrgTables();
  const data: Record<string, unknown> = { updatedAt: new Date() };
  if (p.status && (INQUIRY_STATUSES as readonly string[]).includes(p.status)) data.status = p.status;
  if (p.note !== undefined) data.note = p.note ? clean(p.note, 2000) : null;
  if (p.teamId !== undefined) data.teamId = p.teamId;
  const n = await prisma.orgInquiry.updateMany({ where: { id }, data });
  return n.count === 1;
}
