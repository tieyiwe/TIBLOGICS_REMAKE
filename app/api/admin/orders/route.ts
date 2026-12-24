import { refusedWrite } from "@/lib/http/db-error";
import { jsonObject } from "@/lib/http/body";
import { auditFromRequest } from "@/lib/admin/audit";
import { isReversed } from "@/lib/payments/guard";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

// GET — list orders (admin)
export async function GET() {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  const orders = await prisma.order
    .findMany({ orderBy: { createdAt: "desc" }, take: 200 })
    .catch((err) => {
      console.error("[admin/orders GET]", err);
      return null;
    });

  if (orders === null) {
    return NextResponse.json({ error: "Database error — run Sync Database", orders: [] }, { status: 500 });
  }
  return NextResponse.json({ orders });
}

// PATCH — update order status ({ id, status })
export async function PATCH(req: NextRequest) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const { id, status } = await jsonObject(req);
    const allowed = ["pending", "paid", "fulfilled", "cancelled", "refunded"];
    if (!id || !allowed.includes(status)) {
      return NextResponse.json({ error: "Invalid id or status" }, { status: 400 });
    }
    // The money went back (refund or lost dispute): the order, and its download
    // links, cannot be opened again from here. A new sale is a new order.
    if (status !== "refunded" && status !== "cancelled") {
      const cur = await prisma.order.findUnique({ where: { id: String(id) }, select: { stripeSessionId: true } });
      // A dispute is different: it can be won or withdrawn, and then the
      // customer has paid. Only a refund locks the order for good.
      if (cur?.stripeSessionId && (await isReversed(cur.stripeSessionId))) {
        const mark = await prisma.reversedPayment.findUnique({ where: { sessionId: cur.stripeSessionId }, select: { kind: true } });
        if (mark?.kind !== "dispute") {
          return NextResponse.json({ error: "This payment was refunded, so the order stays refunded." }, { status: 409 });
        }
      }
    }
    const order = await prisma.order.update({ where: { id }, data: { status } });
    await auditFromRequest("order.status", { type: "order", id, label: order.email ?? null }, { status });
    return NextResponse.json({ order });
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    console.error("[admin/orders PATCH]", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
