import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, requirePermission } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { ORG_TYPES } from "@/lib/learn/orgs/config";
import { createOrganization, listOrganizations, OrgError } from "@/lib/learn/orgs/deals";
import { listInquiries } from "@/lib/learn/orgs/inquiries";
import { TEAM_MAX_SEATS } from "@/lib/learn/team/config";

// Admin > AI Academy > Organizations: inquiries and deals (admin only).
export async function GET() {
  const authErr = await requirePermission("*");
  if (authErr) return authErr;
  const [inquiries, organizations] = await Promise.all([listInquiries(), listOrganizations()]);
  return NextResponse.json({ inquiries, organizations });
}

const Id = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
const Programs = z.union([z.literal("all"), z.array(Id).min(1).max(200)]);
const Create = z.object({
  name: z.string().trim().min(2).max(80),
  orgType: z.enum(ORG_TYPES),
  location: z.string().trim().max(120).optional().nullable(),
  managerName: z.string().trim().min(2).max(120),
  managerEmail: z.string().trim().toLowerCase().email().max(254),
  seats: z.number().int().min(1).max(TEAM_MAX_SEATS),
  programs: Programs,
  until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  inquiryId: z.string().uuid().optional().nullable(),
  locale: z.enum(["en", "fr", "sw"]).optional(),
});

/** Make a deal: the organization, its manager (created if new) and the welcome email. */
export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const authErr = await requirePermission("*");
  if (authErr) return authErr;
  if (!(await checkRateLimit("admin-orgs:write", 30, 60_000))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const parsed = Create.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Name, type, manager name and email, seats and programs are required." }, { status: 400 });
  try {
    const r = await createOrganization(parsed.data);
    return NextResponse.json({ ok: true, ...r });
  } catch (err) {
    if (err instanceof OrgError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[POST /api/admin/learn/organizations]", err);
    return NextResponse.json({ error: "The organization could not be created." }, { status: 500 });
  }
}
