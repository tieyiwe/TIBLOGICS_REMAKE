import { Prisma } from "@prisma/client";
import { writable } from "@/lib/admin/writable";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/require-admin";

export async function GET(req: NextRequest) {
  const unauth = await requirePermission("agents");
  if (unauth) return unauth;

  const { searchParams } = new URL(req.url);
  const toAgent = searchParams.get("toAgent");
  const unreadOnly = searchParams.get("unread") === "true";

  const messages = await prisma.agentMessage.findMany({
    where: {
      ...(toAgent ? { toAgent } : {}),
      ...(unreadOnly ? { read: false } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json(messages);
}

export async function POST(req: NextRequest) {
  const unauth = await requirePermission("agents");
  if (unauth) return unauth;

  const data = writable(Prisma.AgentMessageScalarFieldEnum, await req.json().catch(() => null));
  if (!data) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  try {
    const msg = await prisma.agentMessage.create({ data: data as Prisma.AgentMessageCreateInput });
    return NextResponse.json(msg, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid or missing fields" }, { status: 400 });
  }
}
