import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/require-admin";
import { currentStaff, writeGuard } from "@/lib/admin/command-center/guard";
import { deliverAdminAlert } from "@/lib/admin/push/send";

// "Send a test alert" to the signed-in person's own devices.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const err = await requireAdmin();
  if (err) return err;
  const staff = await currentStaff();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const blocked = await writeGuard(req, staff, "push-test", { max: 5 });
  if (blocked) return blocked;
  const results = await deliverAdminAlert({
    kind: "test",
    to: staff.id,
    title: "Alerts are on",
    body: "This is how new bookings, requests and payments will reach you.",
    href: "/admin_pro",
    tag: "test",
  });
  // Per device: what the push service answered (shown on the Alerts page,
  // so a problem can be told apart from a phone hiding the notification).
  return NextResponse.json({ ok: true, sent: results.filter((r) => r.ok).length, results });
}
