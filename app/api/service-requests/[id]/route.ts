import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/require-admin";
import { currentStaff, writeGuard } from "@/lib/admin/command-center/guard";
import { addNote, getRequest, setFollowUp, setStage } from "@/lib/service-requests/service";
import { normalizeStage, STAGE_KEYS } from "@/lib/service-requests/stages";

// One service request (Admin › Requests): GET it with its timeline; PATCH
// its stage, a note, or the follow-up date. Staff with the "service_requests"
// permission only (proxy.ts + lib/admin/access-map.ts); same-site JSON writes.

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  const { id } = await params;
  const found = await getRequest(id);
  return found ? NextResponse.json(found) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

const Patch = z
  .object({
    // "status" is the older name of "stage" (kept for old screens).
    stage: z.string().max(20).optional(),
    status: z.string().max(20).optional(),
    note: z.string().trim().min(1).max(4000).optional(),
    followUpAt: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()]).optional(),
  })
  .strict();

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  const staff = await currentStaff();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const blocked = await writeGuard(req, staff, "service-requests", { max: 120 });
  if (blocked) return blocked;
  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { id } = await params;
  const b = parsed.data;
  const wanted = b.stage ?? b.status;
  // Only a known stage (or an older word for one): anything else is refused,
  // never quietly read as "New".
  if (wanted !== undefined && !([...STAGE_KEYS, "CONTACTED", "PENDING"] as string[]).includes(wanted.toUpperCase())) return NextResponse.json({ error: "Invalid stage" }, { status: 400 });
  if (!(await getRequest(id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const actor = staff.name || staff.email;
  if (wanted !== undefined) await setStage(id, normalizeStage(wanted), actor);
  if (b.note) await addNote(id, b.note, actor);
  if (b.followUpAt !== undefined) await setFollowUp(id, b.followUpAt ? new Date(`${b.followUpAt}T12:00:00Z`) : null);
  return NextResponse.json(await getRequest(id));
}
