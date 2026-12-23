import { refusedWrite } from "@/lib/http/db-error";
import { jsonObject } from "@/lib/http/body";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { inviteAfterAppointment } from "@/lib/reviews/invites";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  try {
    const { id } = await params;
    const appointment = await prisma.appointment.findUnique({ where: { id } });
    if (!appointment) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    return NextResponse.json(appointment);
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    return NextResponse.json({ error: "Failed to fetch appointment" }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Completing an appointment emails the client, so cross-site posts are refused.
  const csrf = csrfGuard(req);
  if (csrf) return csrf;
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  try {
    const { id } = await params;
    const body = await jsonObject(req);
    const allowedFields = ["status", "zoomLink", "notes", "cancelReason", "reminderSent", "confirmedAt"];
    const data: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (field in body) data[field] = body[field];
    }
    // The owner can set the attendance by hand (the client answered by phone or email).
    if ("attendance" in body) {
      if (!["pending", "yes", "maybe", "no"].includes(body.attendance)) return NextResponse.json({ error: "Invalid attendance" }, { status: 400 });
      data.attendance = body.attendance;
      data.attendanceAt = new Date();
    }
    if (data.status === "CANCELLED" && !("cancelledAt" in data)) {
      data.cancelledAt = new Date();
    }
    const before = data.status === "COMPLETED" ? await prisma.appointment.findUnique({ where: { id }, select: { status: true } }) : null;
    const appointment = await prisma.appointment.update({ where: { id }, data });
    // Just completed: invite the client to leave a review (once per address, ever).
    if (before && before.status !== "COMPLETED" && appointment.status === "COMPLETED") {
      void inviteAfterAppointment(appointment);
    }
    return NextResponse.json(appointment);
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    return NextResponse.json({ error: "Failed to update appointment" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  try {
    const { id } = await params;
    await prisma.appointment.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    return NextResponse.json({ error: "Failed to delete appointment" }, { status: 500 });
  }
}
