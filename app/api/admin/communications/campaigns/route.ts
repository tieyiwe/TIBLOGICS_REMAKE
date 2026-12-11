import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard, hasCapability, learnerStaff } from "@/lib/learn/account-status/admin-auth";
import { ComposeSchema, createCampaign } from "@/lib/learn/inbox/campaigns";
import { resolveAudience } from "@/lib/learn/inbox/audience";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Send now, or schedule, a message to learners (owner or admin only).
export async function POST(req: NextRequest) {
  const csrf = csrfGuard(req);
  if (csrf) return csrf;
  const { session, error } = await learnerStaff("manage", "communications");
  if (error) return error;
  if (!(await checkRateLimit(`comms-create:${session.user.email}`, 30, 3_600_000))) {
    return NextResponse.json({ error: "Too many sends in an hour." }, { status: 429 });
  }
  const parsed = ComposeSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid message" }, { status: 400 });
  // Team & Roles capabilities: sending at all, and broadcasting to everyone.
  if (!hasCapability(session, "comms.send")) return NextResponse.json({ error: "You do not have permission to send messages." }, { status: 403 });
  // "All learners" in any form (the option, a segment with no filter, or a
  // list that covers everyone) needs the broadcast permission.
  if (!hasCapability(session, "comms.send_all")) {
    const a = parsed.data.audience;
    const emptySegment = a.type === "segment" && Object.values(a.segment ?? {}).every((v) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0));
    let everyone = a.type === "all" || emptySegment;
    if (!everyone && a.type !== "one") {
      const [n, total] = await Promise.all([resolveAudience(a).then((ids) => ids.length), prisma.student.count()]);
      everyone = total > 1 && n >= total;
    }
    if (everyone) return NextResponse.json({ error: "Sending to all learners needs the Send to all learners permission." }, { status: 403 });
  }
  try {
    const r = await createCampaign(session, parsed.data);
    if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });
    return NextResponse.json({ ok: true, id: r.id, recipients: r.recipients, scheduled: r.scheduled, report: r.report });
  } catch (err) {
    console.error("[comms/create]", err);
    return NextResponse.json({ error: "The message could not be created." }, { status: 500 });
  }
}
