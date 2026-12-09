import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getBookingSettings, saveBookingSettings, SITE } from "@/lib/booking/notify";
import resend from "@/lib/resend";

// Booking settings (staff): who gets the new-booking alert, and which reminders go out.
export async function GET() {
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  return NextResponse.json(await getBookingSettings());
}

const Body = z.object({
  alertTo: z.array(z.string().trim().toLowerCase().email().max(254)).min(1).max(10),
  reminder24: z.boolean(),
  reminder1: z.boolean(),
});

export async function PUT(req: NextRequest) {
  const csrf = csrfGuard(req);
  if (csrf) return csrf;
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Add at least one valid email for booking alerts." }, { status: 400 });
  return NextResponse.json(await saveBookingSettings(parsed.data));
}

/** Send a test alert to the alert list, and say whether the mail server accepted it. */
export async function POST(req: NextRequest) {
  const csrf = csrfGuard(req);
  if (csrf) return csrf;
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  const s = await getBookingSettings();
  try {
    await resend.emails.send({
      to: s.alertTo,
      subject: "🗓️ Test: TIBLOGICS booking alert",
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;"><h2 style="color:#1B3A6B;">Booking alerts work ✓</h2><p style="color:#3A4A5C;">This is a test. When someone books a meeting, an alert like this one reaches these addresses at once: ${s.alertTo.map((x) => x.replace(/[<>&"]/g, "")).join(", ")}.</p><p style="color:#3A4A5C;">If it landed in spam, mark it as "not spam" so real alerts reach your inbox.</p><p><a href="${SITE}/admin_pro/appointments" style="color:#F47C20;font-weight:bold;">Open appointments →</a></p></div>`,
    });
    return NextResponse.json({ ok: true, sentTo: s.alertTo });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err instanceof Error ? err.message : String(err)).slice(0, 300), sentTo: s.alertTo }, { status: 502 });
  }
}
