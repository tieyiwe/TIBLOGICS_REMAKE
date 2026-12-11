import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { ANSWERS, idFromToken, recordAttendance } from "@/lib/booking/notify";

// The client's answer to "Will you attend?" (/book/attend/<token>). The
// signed token in their emails is the key: no sign-in. Same-site JSON only.
const Body = z.object({
  token: z.string().min(10).max(120),
  answer: z.enum(ANSWERS),
  note: z.string().max(500).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  if (!(await checkRateLimit(`book-attend:${clientIp(req.headers)}`, 30, 3_600_000))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });
  const id = idFromToken(parsed.data.token);
  if (!id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const a = await recordAttendance(id, parsed.data.answer, parsed.data.note);
  if (!a) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (a.status === "CANCELLED") return NextResponse.json({ error: "Cancelled", status: "CANCELLED" }, { status: 409 });
  return NextResponse.json({ ok: true, attendance: a.attendance });
}
