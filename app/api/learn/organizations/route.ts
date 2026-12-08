import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { getLocale, getT } from "@/lib/i18n/server";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { ORG_SIZES, ORG_TYPES } from "@/lib/learn/orgs/config";
import { submitInquiry } from "@/lib/learn/orgs/inquiries";

// The public organization inquiry (/learning-box/organizations). No sign-in.
// Same-site JSON only, rate limited per network and per address; a hidden
// field catches bots (they get the same thank-you, nothing is stored).
const Body = z.object({
  orgName: z.string().trim().min(2).max(160),
  orgType: z.enum(ORG_TYPES),
  members: z.enum(ORG_SIZES),
  country: z.string().trim().min(2).max(80),
  city: z.string().trim().max(80).optional().nullable(),
  contactName: z.string().trim().min(2).max(120),
  contactRole: z.string().trim().max(120).optional().nullable(),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(30).optional().nullable(),
  website: z.string().trim().max(200).optional().nullable(),
  goals: z.string().trim().max(2000).optional().nullable(),
  consent: z.literal(true),
  company: z.string().max(200).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`org-inquiry:${ip}`, 20, 3_600_000))) {
    return NextResponse.json({ error: t("learn.org.form.tooMany") }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: t("learn.org.form.invalid") }, { status: 400 });
  // The hidden "company" field: only bots fill it.
  if (parsed.data.company) return NextResponse.json({ ok: true, reference: null });
  if (!(await checkRateLimit(`org-inquiry:email:${parsed.data.email.toLowerCase()}`, 3, 86_400_000))) {
    return NextResponse.json({ error: t("learn.org.form.tooMany") }, { status: 429 });
  }
  try {
    const r = await submitInquiry({ ...parsed.data, locale });
    return NextResponse.json({ ok: true, reference: r.reference });
  } catch (err) {
    console.error("[POST /api/learn/organizations]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: t("learn.org.form.generic") }, { status: 500 });
  }
}
