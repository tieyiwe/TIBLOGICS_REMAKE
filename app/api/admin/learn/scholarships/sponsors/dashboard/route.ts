import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/admin/audit";
import { normEmail } from "@/lib/growth/outreach/normalize";
import { scholarshipWriter } from "@/lib/learn/scholarship/guard";
import { sponsorReport } from "@/lib/learn/scholarship/admin";
import { resetSponsorDashboard, sponsorDashboardUrl } from "@/lib/learn/scholarship/sponsor-dashboard";
import { sendSponsorDashboardLink } from "@/lib/learn/scholarship/emails";

// A sponsor's private dashboard link: show it, email it to the sponsor, or
// reset it (the old link stops working).
const Body = z.object({
  sponsor: z.string().trim().min(1).max(200),
  action: z.enum(["link", "send", "reset"]),
  to: z.string().max(320).nullish(),
});

export async function POST(req: NextRequest) {
  const { session, error } = await scholarshipWriter(req);
  if (error) return error;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });
  const r = await sponsorReport(parsed.data.sponsor);
  if (!r.awarded) return NextResponse.json({ error: "No awards for this sponsor." }, { status: 404 });
  const url = parsed.data.action === "reset" ? await resetSponsorDashboard(r.sponsor) : await sponsorDashboardUrl(r.sponsor);
  if (parsed.data.action === "send") {
    const to = parsed.data.to ? normEmail(parsed.data.to) : r.email;
    if (!to) return NextResponse.json({ error: "Add a sponsor email (on an award or here)." }, { status: 400 });
    try {
      await sendSponsorDashboardLink(to, r.sponsor, url);
    } catch (err) {
      console.error("[admin/scholarships/sponsors/dashboard]", err);
      return NextResponse.json({ error: "The email could not be sent." }, { status: 502 });
    }
    await audit(session, "scholarship.sponsor.dashboard.send", { type: "sponsor", id: r.sponsor, label: to }, {});
    return NextResponse.json({ ok: true, url, sentTo: to });
  }
  if (parsed.data.action === "reset") await audit(session, "scholarship.sponsor.dashboard.reset", { type: "sponsor", id: r.sponsor, label: r.sponsor }, {});
  return NextResponse.json({ ok: true, url });
}
