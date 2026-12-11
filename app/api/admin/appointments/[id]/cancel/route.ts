import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { ensureBookingColumns } from "@/lib/booking/db";
import { sendCancellation } from "@/lib/booking/notify";

const Body = z.object({
  reason: z.string().trim().max(1000).optional().nullable(),
  /** Email the client the cancellation with the reason (default yes). */
  notify: z.boolean().optional(),
});

/** Cancel a booking with a reason; the client is told (and the invite leaves their calendar). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const csrf = csrfGuard(req);
  if (csrf) return csrf;
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });
  await ensureBookingColumns().catch(() => {});
  const reason = parsed.data.reason?.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim() || null;
  const before = await prisma.appointment.findUnique({ where: { id } });
  if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const a = await prisma.appointment.update({ where: { id }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason ?? "Cancelled by TIBLOGICS" } });
  let notified = false;
  let notifyError: string | null = null;
  if (parsed.data.notify !== false && before.status !== "CANCELLED") {
    try {
      await sendCancellation(a, reason);
      await prisma.appointment.update({ where: { id }, data: { cancelNotifiedAt: new Date() } });
      notified = true;
    } catch (err) {
      notifyError = (err instanceof Error ? err.message : String(err)).slice(0, 200);
      console.error("[admin/appointments/cancel] email", notifyError);
    }
  }
  return NextResponse.json({ ok: true, notified, notifyError, appointment: { ...a, cancelNotifiedAt: notified ? new Date() : a.cancelNotifiedAt } });
}
