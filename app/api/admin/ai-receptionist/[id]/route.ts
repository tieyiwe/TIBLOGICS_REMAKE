import { jsonObject } from "@/lib/http/body";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requirePermission } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { ensureReceptionistTables } from "@/lib/receptionist/db";
import { manageUrl } from "@/lib/receptionist/config";
import { hashManageToken, newManageToken } from "@/lib/receptionist/token";

// POST { action: "new-link" }: owner or admin only. Only a hash of the owner's
// manage link is stored, so it cannot be shown again; this issues a new one
// (the old link stops working) for staff to open or send to the owner.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const denied = await requirePermission("*");
  if (denied) return denied;
  const { id } = await params;
  const body = await jsonObject(req);
  if (body?.action !== "new-link") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  await ensureReceptionistTables();
  const token = newManageToken();
  const res = await prisma.receptionistBot.updateMany({ where: { id: String(id).slice(0, 64) }, data: { manageHash: hashManageToken(token) } });
  if (res.count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ url: manageUrl(token) });
}
