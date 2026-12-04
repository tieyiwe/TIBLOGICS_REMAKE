import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { cyberGuard } from "@/lib/cyber/access";
import { auditFromRequest } from "@/lib/admin/audit";
import { normEmail } from "@/lib/growth/outreach/normalize";
import { AgentSettingsInput, saveAgentSettings } from "@/lib/agent-ready/settings";
import { deliverPurchase, grantTier } from "@/lib/agent-ready/service";

// Admin > AI Agent Readiness actions. Scanner leads "manage" access (the same
// as the cyber scanner: these change prices and give paid products away).
//   { action: "settings", settings }        prices, reuse window, free first scan
//   { action: "resend", id }                send the purchase email again
//   { action: "grant", id, tier, email? }   give the report or the kit, then send it

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("settings"), settings: AgentSettingsInput }),
  z.object({ action: z.literal("resend"), id: z.string().regex(/^ar[0-9a-f]{24}$/) }),
  z.object({ action: z.literal("grant"), id: z.string().regex(/^ar[0-9a-f]{24}$/), tier: z.enum(["report", "kit"]), email: z.string().max(254).optional() }),
]);

export async function POST(req: NextRequest) {
  const g = await cyberGuard(req);
  if (g.denied) return g.denied;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  const b = parsed.data;

  if (b.action === "settings") {
    await saveAgentSettings(b.settings);
    await auditFromRequest("agent_ready.settings", { type: "setting", id: "agent_ready_settings" }, b.settings).catch(() => {});
    return NextResponse.json({ ok: true });
  }

  const row = await prisma.agentReadyScan.findUnique({ where: { id: b.id } });
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (b.action === "resend") {
    if (row.tier === "free") return NextResponse.json({ error: "Nothing was bought on this check" }, { status: 400 });
    const out = await deliverPurchase(row.id, row.tier === "kit" ? "kit" : "report");
    await auditFromRequest("agent_ready.resend", { type: "agent_ready_scan", id: row.id, label: row.host }, { ok: out.ok }).catch(() => {});
    return out.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: out.error ?? "Not sent" }, { status: 502 });
  }

  // grant
  const email = b.email ? normEmail(b.email) : row.email;
  if (b.email && !email) return NextResponse.json({ error: "That email address is not valid" }, { status: 400 });
  if (!email) return NextResponse.json({ error: "Add the email address to send it to" }, { status: 400 });
  if (!(await grantTier(row.id, b.tier, g.email, email))) return NextResponse.json({ error: "This check already has that (or more)" }, { status: 409 });
  await auditFromRequest("agent_ready.grant", { type: "agent_ready_scan", id: row.id, label: row.host }, { tier: b.tier, email }).catch(() => {});
  const sent = await deliverPurchase(row.id, b.tier);
  return NextResponse.json({ ok: true, emailed: sent.ok, error: sent.ok ? undefined : sent.error });
}
