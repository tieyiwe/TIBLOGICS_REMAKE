import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { sameOrigin } from "@/lib/learn/account-status/admin-auth";
import { ensurePolicyTables } from "@/lib/policy/db";
import { startPolicyGeneration } from "@/lib/policy/generate";

// Staff action on a paid kit: write it again with a fresh allowance of
// attempts (a failed run, or one stuck waiting). The writing runs after the
// response; the admin list shows the status.
export const maxDuration = 300;

const Body = z.object({ action: z.literal("retry") });

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  if (!sameOrigin(req)) return NextResponse.json({ error: "Cross-site request refused" }, { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Unknown action" }, { status: 400 });

  await ensurePolicyTables();
  const row = await prisma.aiPolicy.findUnique({ where: { id }, select: { status: true, generationStartedAt: true } });
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const stuck = row.status === "generating" && (!row.generationStartedAt || row.generationStartedAt.getTime() < Date.now() - 15 * 60_000);
  if (!(row.status === "failed" || row.status === "paid" || stuck)) {
    return NextResponse.json({ error: "Only a paid kit that failed, or is waiting or stuck, can be written again." }, { status: 409 });
  }
  // A fresh allowance; "failed" is claimable at once (no backoff).
  await prisma.aiPolicy.update({ where: { id }, data: { status: "failed", attempts: 0, generationStartedAt: null, updatedAt: new Date() } });
  const outcome = await startPolicyGeneration(id);
  return NextResponse.json({ outcome });
}
