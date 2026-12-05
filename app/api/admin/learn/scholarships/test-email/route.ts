import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/admin/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { scholarshipWriter } from "@/lib/learn/scholarship/guard";
import { checkScholarshipMail } from "@/lib/resend";

// Admin > Scholarships > Email check: sign in to the scholarship mailbox and
// send a test to one address, showing the mail server's answer. Same people
// as awarding; 10 tests an hour each.

const Body = z.object({ to: z.string().trim().toLowerCase().email().max(320), pdf: z.boolean().default(false) });

export async function POST(req: NextRequest) {
  const { session, error } = await scholarshipWriter(req);
  if (error) return error;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (!(await checkRateLimit(`scholarship-mail-test:${session.user.email}`, 10, 3_600_000))) {
    return NextResponse.json({ error: "Ten tests an hour. Try again later." }, { status: 429 });
  }
  const r = await checkScholarshipMail(parsed.data.to, parsed.data.pdf);
  await audit(session, "scholarship.mail_test", { type: "email", id: parsed.data.to, label: parsed.data.to }, { ok: !!r.sent && !r.error, pdf: parsed.data.pdf });
  return NextResponse.json(r);
}
