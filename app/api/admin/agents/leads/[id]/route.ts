import { Prisma } from "@prisma/client";
import { writable } from "@/lib/admin/writable";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/require-admin";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const unauth = await requirePermission("agents");
  if (unauth) return unauth;

  const { id } = await params;
  const data = writable(Prisma.AgentLeadScalarFieldEnum, await req.json().catch(() => null));
  if (!data) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  try {
    const lead = await prisma.agentLead.update({ where: { id }, data });
    return NextResponse.json(lead);
  } catch {
    return NextResponse.json({ error: "Not found, or invalid fields" }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const unauth = await requirePermission("agents");
  if (unauth) return unauth;

  const { id } = await params;
  const gone = await prisma.agentLead.deleteMany({ where: { id } });
  if (!gone.count) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
