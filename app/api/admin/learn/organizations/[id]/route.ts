import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, requirePermission } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { ORG_TYPES } from "@/lib/learn/orgs/config";
import { OrgError, sendManagerWelcome, updateOrganization } from "@/lib/learn/orgs/deals";
import { TEAM_MAX_SEATS } from "@/lib/learn/team/config";

const Id = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
const Patch = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  orgType: z.enum(ORG_TYPES).optional(),
  location: z.string().trim().max(120).optional().nullable(),
  programs: z.union([z.literal("all"), z.array(Id).min(1).max(200)]).optional(),
  until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  seats: z.number().int().min(1).max(TEAM_MAX_SEATS).optional(),
  /** Send the manager's welcome email again (a new password link if they never signed in). */
  resendWelcome: z.literal(true).optional(),
});

/** Edit a deal: programs, end date, seats, details; or resend the manager's welcome. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const authErr = await requirePermission("*");
  if (authErr) return authErr;
  if (!(await checkRateLimit("admin-orgs:write", 30, 60_000))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const { id } = await params;
  if (!Id.safeParse(id).success) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = Patch.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input." }, { status: 400 });
  const { resendWelcome, ...changes } = parsed.data;
  try {
    if (Object.keys(changes).length) await updateOrganization(id, changes);
    if (resendWelcome) await sendManagerWelcome(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof OrgError) return NextResponse.json({ error: err.message }, { status: err.message === "Not found" ? 404 : 400 });
    console.error("[PATCH /api/admin/learn/organizations/:id]", err);
    return NextResponse.json({ error: "The change could not be saved." }, { status: 500 });
  }
}
