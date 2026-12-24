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
  // Admin app alert: a client who can't make it, or isn't sure.
  if (parsed.data.answer !== "yes") {
    const who = [a.firstName, a.lastName ? `${a.lastName.trim()[0]}.` : ""].filter(Boolean).join(" ");
    void import("@/lib/admin/push/send")
      .then((m) =>
        m.pushAdminAlert({
          kind: "booking",
          title: parsed.data.answer === "no" ? `Can't attend: ${who}` : `Not sure they can attend: ${who}`,
          body: `${a.date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}, ${a.timeSlot}`,
          href: "/admin_pro/appointments",
          tag: `rsvp-${id}`,
        }),
      )
      .catch(() => {});
  }
  return NextResponse.json({ ok: true, attendance: a.attendance });
}
