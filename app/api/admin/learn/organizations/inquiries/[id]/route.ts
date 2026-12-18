import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, requirePermission } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { INQUIRY_STATUSES } from "@/lib/learn/orgs/config";
import { updateInquiry } from "@/lib/learn/orgs/inquiries";

const Patch = z.object({
  status: z.enum(INQUIRY_STATUSES).optional(),
  note: z.string().max(2000).optional().nullable(),
});

/** Follow-up on an inquiry: its status (meeting booked, proposal, won, lost) and a private note. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const authErr = await requirePermission("*");
  if (authErr) return authErr;
  if (!(await checkRateLimit("admin-orgs:write", 30, 60_000))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = Patch.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input." }, { status: 400 });
  const ok = await updateInquiry(id, parsed.data);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
