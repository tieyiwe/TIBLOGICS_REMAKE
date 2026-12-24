import { isRefunded } from "@/lib/payments/guard";
import { SEAT_STATUSES } from "@/lib/events/statuses";
import { isRegistrationStatus } from "@/lib/events/statuses";
import { readBody } from "@/lib/http/body";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { listLimit } from "@/lib/admin/list-limit";
import prisma from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");
  const status = searchParams.get("status");

  const where: Record<string, unknown> = {};
  if (slug) where.eventSlug = slug;
  if (status) where.status = status;

  const registrations = await prisma.eventRegistration.findMany({
    where,
    orderBy: { createdAt: "desc" },
    // Grows with every event; the summary below counts what was read, so a
    // larger ?limit= is available when a whole cohort is genuinely needed.
    take: listLimit(req.url, { def: 500, max: 5000 }),
    select: {
      id: true,
      createdAt: true,
      eventSlug: true,
      eventName: true,
      firstName: true,
      lastName: true,
      email: true,
      whatsapp: true,
      role: true,
      goal: true,
      referral: true,
      paymentMethod: true,
      price: true,
      currency: true,
      status: true,
      notes: true,
      confirmationNumber: true,
    },
  });

  // Summary counts per event
  const summary = await prisma.eventRegistration.groupBy({
    by: ["eventSlug", "status"],
    _count: { id: true },
  });

  return NextResponse.json({ registrations, summary });
}

export async function PATCH(req: NextRequest) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  const { id, status, notes } = await readBody<{ id?: string; status?: string; notes?: string | null }>(req);
  if (typeof id !== "string" || !id) return NextResponse.json({ error: "id required" }, { status: 400 });
  if (status !== undefined && !isRegistrationStatus(status)) return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  if (notes !== undefined && notes !== null && (typeof notes !== "string" || notes.length > 5000)) {
    return NextResponse.json({ error: "Invalid notes" }, { status: 400 });
  }
  const cur = await prisma.eventRegistration.findUnique({ where: { id }, select: { stripeSessionId: true } });
  if (!cur) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // The money went back: the seat cannot be given again on that payment.
  if (status !== undefined && (SEAT_STATUSES as readonly string[]).includes(status) && (await isRefunded(cur.stripeSessionId))) {
    return NextResponse.json({ error: "This payment was refunded, so the seat stays refunded." }, { status: 409 });
  }

  const reg = await prisma.eventRegistration.update({
    where: { id },
    data: {
      ...(status !== undefined && { status }),
      ...(notes !== undefined && { notes }),
    },
  });
  return NextResponse.json({ registration: reg });
}
