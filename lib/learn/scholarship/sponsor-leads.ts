import { randomUUID } from "crypto";
import prisma from "@/lib/prisma";
import { isLocale } from "@/lib/i18n/config";
import { normEmail } from "@/lib/growth/outreach/normalize";
import { SCHOLARSHIP_ADDRESS, scholarshipMailer } from "@/lib/resend";
import { LEARN_SITE, learnEmailEsc as esc, learnEmailP as p, learnEmailShell as shell } from "@/lib/learn/emails";
import { translator } from "@/lib/learn/i18n";

// "Become a sponsor" (the scholarship pages): people and organizations
// offering to fund Tilo Vision Scholarships. Staff follow up in Admin > AI
// Academy > Scholarships > Sponsor requests; once a sponsor funds awards,
// their name on the awards gives them the impact reports and the sponsor
// dashboard (./sponsor-dashboard.ts).

import { LEAD_STATUSES, SPONSOR_KINDS, SPONSOR_SUPPORT, type LeadStatus, type SponsorKind, type SponsorSupport } from "./sponsor-config";
export { LEAD_STATUSES, SPONSOR_KINDS, SPONSOR_SUPPORT, type LeadStatus, type SponsorKind, type SponsorSupport };

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "ScholarshipSponsorLead" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "orgName" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'individual',
    "country" TEXT,
    "support" TEXT,
    "message" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "status" TEXT NOT NULL DEFAULT 'new',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScholarshipSponsorLead_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "ScholarshipSponsorLead_status_createdAt_idx" ON "ScholarshipSponsorLead"("status", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "ScholarshipSponsorLead_email_idx" ON "ScholarshipSponsorLead"("email")`,
];

let ready: Promise<void> | null = null;
export function ensureSponsorLeadTable(): Promise<void> {
  ready ??= (async () => {
    for (const sql of STATEMENTS) await prisma.$executeRawUnsafe(sql);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max) : "");

export interface SponsorLeadInput {
  name: string;
  email: string;
  orgName?: string | null;
  kind: SponsorKind;
  country?: string | null;
  support?: SponsorSupport | null;
  message?: string | null;
  locale?: string | null;
}

/** Stores the offer and sends the thank-you and the staff alert. The same address within a day is not stored twice. */
export async function submitSponsorLead(input: SponsorLeadInput): Promise<void> {
  await ensureSponsorLeadTable();
  const email = normEmail(input.email);
  if (!email) throw new Error("invalid email");
  const row = {
    name: clean(input.name, 120),
    email,
    orgName: clean(input.orgName, 160) || null,
    kind: (SPONSOR_KINDS as readonly string[]).includes(input.kind) ? input.kind : "other",
    country: clean(input.country, 80) || null,
    support: input.support && (SPONSOR_SUPPORT as readonly string[]).includes(input.support) ? input.support : null,
    message: clean(input.message, 2000) || null,
    locale: isLocale(input.locale) ? input.locale : "en",
  };
  const recent = await prisma.scholarshipSponsorLead.findFirst({ where: { email, createdAt: { gte: new Date(Date.now() - 86_400_000) } }, select: { id: true } });
  if (recent) return;
  await prisma.scholarshipSponsorLead.create({ data: { id: randomUUID(), ...row } });
  await Promise.allSettled([sendSponsorThanks(row), sendSponsorAlert(row)]).then((rs) =>
    rs.forEach((r) => r.status === "rejected" && console.error("[sponsor-lead] email", r.reason instanceof Error ? r.reason.message : r.reason)),
  );
}

async function sendSponsorThanks(r: { name: string; email: string; orgName: string | null; locale: string }) {
  const t = translator(r.locale);
  const first = esc(r.name.split(/\s+/)[0] ?? r.name);
  const body =
    p(t("learn.sponsor.email.hello", { name: first })) +
    p(t("learn.sponsor.email.p1")) +
    p(t("learn.sponsor.email.p2")) +
    p(t("learn.sponsor.email.p3")) +
    p(t("learn.sponsor.email.sign"));
  await scholarshipMailer.emails.send({
    to: r.email,
    subject: t("learn.sponsor.email.subject"),
    html: shell(t, t("learn.sponsor.email.title"), body, { href: `${LEARN_SITE}/tilo-vision-scholarship`, label: `${t("learn.sponsor.email.cta")} →` }),
  });
}

async function sendSponsorAlert(r: SponsorLeadInput & { email: string }) {
  const t = translator("en");
  const row = (k: string, v: string | null | undefined) => `<tr><td style="padding:4px 12px 4px 0;font-size:13px;color:#5b6b72;vertical-align:top;">${k}</td><td style="padding:4px 0;font-size:14px;color:#131A1B;">${esc(v || "–")}</td></tr>`;
  const body =
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px;">
      ${row("Name", r.name)}${row("Email", r.email)}${row("Organization", r.orgName)}${row("Sponsor type", r.kind)}${row("Country", r.country)}${row("Would like to fund", r.support)}
    </table>` +
    (r.message ? `<div style="margin:0 0 14px;padding:12px 16px;background:#F4F7FB;border-radius:8px;font-size:14px;line-height:1.7;white-space:pre-line;">${esc(r.message)}</div>` : "");
  await scholarshipMailer.emails.send({
    to: SCHOLARSHIP_ADDRESS,
    subject: `New Tilo Vision sponsor request: ${r.orgName || r.name}`,
    html: shell(t, "Someone wants to sponsor scholarships", body, { href: `${LEARN_SITE}/admin_pro/learn/scholarships#sponsor-requests`, label: "Open sponsor requests →" }),
  });
}

export async function listSponsorLeads(limit = 200) {
  await ensureSponsorLeadTable();
  return prisma.scholarshipSponsorLead.findMany({ orderBy: { createdAt: "desc" }, take: limit });
}

export async function updateSponsorLead(id: string, p: { status?: LeadStatus; note?: string | null }): Promise<boolean> {
  await ensureSponsorLeadTable();
  const data: Record<string, unknown> = { updatedAt: new Date() };
  if (p.status && (LEAD_STATUSES as readonly string[]).includes(p.status)) data.status = p.status;
  if (p.note !== undefined) data.note = p.note ? clean(p.note, 2000) : null;
  const n = await prisma.scholarshipSponsorLead.updateMany({ where: { id }, data });
  return n.count === 1;
}
