import { Prisma } from "@prisma/client";
import { writable } from "@/lib/admin/writable";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/require-admin";
import { listLimit } from "@/lib/admin/list-limit";

export async function GET(req: NextRequest) {
  const unauth = await requirePermission("agents");
  if (unauth) return unauth;

  const { searchParams } = new URL(req.url);
  const assignedTo = searchParams.get("assignedTo");
  const fromAgent = searchParams.get("fromAgent");
  const status = searchParams.get("status");

  const leads = await prisma.agentLead.findMany({
    where: {
      ...(assignedTo ? { assignedTo } : {}),
      ...(fromAgent ? { fromAgent } : {}),
      ...(status ? { status: status as never } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: listLimit(req.url, { def: 500, max: 5000 }),
  });
  return NextResponse.json(leads);
}

export async function POST(req: NextRequest) {
  const unauth = await requirePermission("agents");
  if (unauth) return unauth;

  const data = writable(Prisma.AgentLeadScalarFieldEnum, await req.json().catch(() => null));
  if (!data) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  try {
    const lead = await prisma.agentLead.create({ data: data as Prisma.AgentLeadCreateInput });
    return NextResponse.json(lead, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid or missing fields" }, { status: 400 });
  }
}
