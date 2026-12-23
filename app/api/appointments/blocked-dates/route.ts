import { refusedWrite } from "@/lib/http/db-error";
import { jsonObject } from "@/lib/http/body";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";

// Public: the dates only. The private reason is for staff (?admin=1).
export async function GET(req: NextRequest) {
  try {
    const blocked = await prisma.blockedDate.findMany({ orderBy: { date: "asc" } });
    const staff = req.nextUrl.searchParams.get("admin") === "1" && !(await requireAdmin());
    return NextResponse.json({ blocked: staff ? blocked : blocked.map((b) => ({ id: b.id, date: b.date })) });
  } catch {
    return NextResponse.json({ blocked: [] });
  }
}

// Staff only — blocking dates removes them from the public calendar, so an
// open endpoint would let anyone shut booking down. GET stays public.
export async function POST(req: NextRequest) {
  const csrf = csrfGuard(req);
  if (csrf) return csrf;
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  try {
    const { date, reason } = await jsonObject(req);
    if (!date) return NextResponse.json({ error: "date required" }, { status: 400 });
    const blocked = await prisma.blockedDate.create({
      data: { date: new Date(date + "T12:00:00.000Z"), reason: reason || null },
    });
    return NextResponse.json({ blocked }, { status: 201 });
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    return NextResponse.json({ error: "Failed to block date" }, { status: 500 });
  }
}

// Staff only — see POST.
export async function DELETE(req: NextRequest) {
  const csrf = csrfGuard(req);
  if (csrf) return csrf;
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  try {
    const { id } = await jsonObject(req);
    await prisma.blockedDate.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
