import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { getLocale, getT } from "@/lib/i18n/server";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { SPONSOR_KINDS, SPONSOR_SUPPORT } from "@/lib/learn/scholarship/sponsor-config";
import { submitSponsorLead } from "@/lib/learn/scholarship/sponsor-leads";

// "Become a sponsor" (the scholarship pages). No sign-in. Same-site JSON only,
// rate limited per network and per address; a hidden field catches bots.
const Body = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  orgName: z.string().trim().max(160).optional().nullable(),
  kind: z.enum(SPONSOR_KINDS),
  country: z.string().trim().max(80).optional().nullable(),
  support: z.enum(SPONSOR_SUPPORT).optional().nullable(),
  message: z.string().trim().max(2000).optional().nullable(),
  consent: z.literal(true),
  website: z.string().max(200).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  if (!(await checkRateLimit(`sponsor-lead:${clientIp(req.headers)}`, 20, 3_600_000))) {
    return NextResponse.json({ error: t("learn.sponsor.form.tooMany") }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: t("learn.sponsor.form.invalid") }, { status: 400 });
  if (parsed.data.website) return NextResponse.json({ ok: true });
  if (!(await checkRateLimit(`sponsor-lead:email:${parsed.data.email.toLowerCase()}`, 3, 86_400_000))) {
    return NextResponse.json({ error: t("learn.sponsor.form.tooMany") }, { status: 429 });
  }
  try {
    await submitSponsorLead({ ...parsed.data, locale });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/scholarship/sponsor]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: t("learn.sponsor.form.generic") }, { status: 500 });
  }
}
