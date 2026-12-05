import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { cyberGuard } from "@/lib/cyber/access";
import { auditFromRequest } from "@/lib/admin/audit";
import { ensurePaidDeliveryTable } from "@/lib/payments/delivery-copy";
import { deliverPurchase } from "@/lib/agent-ready/service";

// POST { id }: send a paid delivery again (the same report or kit, freshly
// generated, to the same address). Scanner leads "manage" access, same-origin.

const Body = z.object({ id: z.string().regex(/^pd[0-9a-f]{24}$/) });

export async function POST(req: NextRequest) {
  const g = await cyberGuard(req);
  if (g.denied) return g.denied;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  await ensurePaidDeliveryTable();
  const d = await prisma.paidDelivery.findUnique({ where: { id: parsed.data.id } });
  if (!d) return NextResponse.json({ error: "Not found" }, { status: 404 });
  let ok = false;
  let error: string | undefined;
  if (d.product === "agent-ready") {
    const out = await deliverPurchase(d.refId, d.kind === "kit" ? "kit" : "report");
    ok = out.ok;
    error = out.error;
  } else {
    const lead = await prisma.scannerLead.findUnique({ where: { id: d.refId }, select: { unlockedAt: true, email: true } });
    if (!lead?.unlockedAt || !lead.email) return NextResponse.json({ error: "This report is not unlocked or has no email" }, { status: 400 });
    try {
      const { sendReportReadyEmail } = await import("@/lib/scanner/email");
      await sendReportReadyEmail(d.refId);
      ok = true;
    } catch (err) {
      error = err instanceof Error ? err.message : "Not sent";
    }
  }
  await auditFromRequest("paid_delivery.resend", { type: "paid_delivery", id: d.id, label: d.host ?? d.toEmail }, { ok }).catch(() => {});
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: error ?? "Not sent" }, { status: 502 });
}
