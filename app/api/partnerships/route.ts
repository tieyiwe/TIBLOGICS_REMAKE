import { clientIp } from "@/lib/client-ip";
import { NextRequest, NextResponse } from "next/server";
import { getT } from "@/lib/i18n/server";
import { prisma } from "@/lib/prisma";
import { isValidEmail, requireAdmin, checkRateLimit } from "@/lib/require-admin";
import { recordTouch } from "@/lib/analytics/touch";

export async function POST(req: NextRequest) {
  const t = await getT();
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`partnerships:${ip}`, 3, 60_000))) {
    return NextResponse.json({ error: t("pages.api.tooMany") }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: t("pages.api.descriptionRequired") }, { status: 400 });
  const { businessName, contactName, email, phone, website, address, description } = body as Record<string, unknown>;
  // Shown to staff as a link: only a real http(s) address is kept.
  const site = typeof website === "string" ? website.trim().slice(0, 500) : "";
  const safeWebsite = (() => {
    if (!site) return null;
    try {
      const u = new URL(/^https?:\/\//i.test(site) ? site : `https://${site}`);
      return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
    } catch {
      return null;
    }
  })();

  if (!businessName || typeof businessName !== "string" || businessName.length > 200) {
    return NextResponse.json({ error: t("pages.api.invalidBusinessName") }, { status: 400 });
  }
  if (!contactName || typeof contactName !== "string" || contactName.length > 200) {
    return NextResponse.json({ error: t("pages.api.invalidContactName") }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: t("pages.api.invalidEmail") }, { status: 400 });
  }
  if (!phone || typeof phone !== "string" || phone.length > 50) {
    return NextResponse.json({ error: t("pages.api.invalidPhone") }, { status: 400 });
  }
  if (!description || typeof description !== "string" || description.length > 5000) {
    return NextResponse.json({ error: t("pages.api.descriptionRequired") }, { status: 400 });
  }

  const created = await prisma.partnershipApplication.create({
    data: {
      businessName: businessName.trim().slice(0, 200),
      contactName: contactName.trim().slice(0, 200),
      email: email.trim().toLowerCase(),
      phone: phone.trim().slice(0, 50),
      website: safeWebsite,
      address: typeof address === "string" ? address.slice(0, 500) : null,
      description: description.slice(0, 5000),
    },
  });
  // Analytics: where this lead came from (first and last touch). Never throws.
  await recordTouch({ kind: "contact", refId: created.id, headers: req.headers });

  return NextResponse.json({ success: true });
}

export async function GET() {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  const applications = await prisma.partnershipApplication.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return NextResponse.json(applications);
}
