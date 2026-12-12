import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/require-admin";
import { currentStaff, writeGuard } from "@/lib/admin/command-center/guard";
import { getRequest, sendReply } from "@/lib/service-requests/service";

// Reply to a service request by email from the admin. The reply is kept on
// the request's timeline, and a new request moves to "Replied".

export const dynamic = "force-dynamic";

const Body = z.object({
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(5).max(8000),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  const staff = await currentStaff();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const blocked = await writeGuard(req, staff, "service-request-reply", { max: 20 });
  if (blocked) return blocked;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write a subject and a message." }, { status: 400 });
  const { id } = await params;
  try {
    const ok = await sendReply(id, parsed.data.subject.replace(/[\r\n]+/g, " "), parsed.data.message, { email: staff.email, name: staff.name });
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (err) {
    console.error("[service-requests/reply]", err);
    return NextResponse.json({ error: "The email could not be sent. Nothing was changed; try again." }, { status: 502 });
  }
  return NextResponse.json(await getRequest(id));
}
