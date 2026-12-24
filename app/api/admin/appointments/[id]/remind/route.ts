import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit, requireAdmin } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { sendReminder } from "@/lib/booking/notify";

/** Send the client a reminder now (with the join link and the attendance question). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrf = csrfGuard(req);
  if (csrf) return csrf;
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  if (!(await checkRateLimit("admin-booking-remind", 30, 60_000))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const { id } = await params;
  const a = await prisma.appointment.findUnique({ where: { id } });
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (a.status === "CANCELLED") return NextResponse.json({ error: "This booking is cancelled." }, { status: 409 });
  try {
    await sendReminder(a, "manual");
    return NextResponse.json({ ok: true, sentTo: a.email });
  } catch (err) {
    console.error("[admin/appointments/remind]", err);
    return NextResponse.json({ error: "The email could not be sent." }, { status: 502 });
  }
}
