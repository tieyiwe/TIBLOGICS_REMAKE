import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { scholarshipWriter } from "@/lib/learn/scholarship/guard";
import { LEAD_STATUSES } from "@/lib/learn/scholarship/sponsor-config";
import { updateSponsorLead } from "@/lib/learn/scholarship/sponsor-leads";

const Patch = z.object({ status: z.enum(LEAD_STATUSES).optional(), note: z.string().max(2000).optional().nullable() });

/** Follow-up on a sponsor request: status and a private note. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await scholarshipWriter(req);
  if (error) return error;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = Patch.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input." }, { status: 400 });
  return (await updateSponsorLead(id, parsed.data)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
