import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/require-admin";
import { auditFromRequest } from "@/lib/admin/audit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { CHOICES, PLAN, runJobNow } from "@/lib/cron/in-process";
import { saveCronPlan } from "@/lib/cron/plan-store";

// Settings > Hosting usage: the job schedule (owner and admins; the access map
// checks the path, this checks again).
//   { action: "plan", plan: { job: "hourly" | "3h" | "6h" | "daily" | "off" } }
//   { action: "run", job }

export const maxDuration = 300;

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("plan"), plan: z.record(z.string(), z.enum(CHOICES)) }),
  z.object({ action: z.literal("run"), job: z.string().max(40) }),
]);

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const denied = await requirePermission("__admin__");
  if (denied) return denied;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const b = parsed.data;
  if (b.action === "plan") {
    const known = new Set(PLAN.map((p) => p[0]));
    const plan = Object.fromEntries(Object.entries(b.plan).filter(([k]) => known.has(k)));
    await saveCronPlan(plan);
    await auditFromRequest("cron.plan", { type: "setting", id: "cron_plan" }, plan).catch(() => {});
    return NextResponse.json({ ok: true });
  }
  if (!PLAN.some((p) => p[0] === b.job)) return NextResponse.json({ error: "Unknown job" }, { status: 404 });
  const result = await runJobNow(b.job);
  await auditFromRequest("cron.run", { type: "job", id: b.job }, { result: result.slice(0, 120) }).catch(() => {});
  return NextResponse.json({ ok: true, result });
}
