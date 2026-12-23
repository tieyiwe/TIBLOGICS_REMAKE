import { jsonObject } from "@/lib/http/body";
import { clientIp } from "@/lib/client-ip";
import { NextRequest, NextResponse } from "next/server";
import { getT } from "@/lib/i18n/server";
import prisma from "@/lib/prisma";
import { isValidEmail, requireAdmin, checkRateLimit } from "@/lib/require-admin";

export async function GET(req: NextRequest) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");

    const where = slug
      ? { source: { startsWith: `event-notify:${slug}` } }
      : { source: { startsWith: "event-notify" } };

    const subscribers = await prisma.newsletterSubscriber.findMany({
      where,
      orderBy: { subscribedAt: "desc" },
      select: { id: true, email: true, firstName: true, whatsapp: true, source: true, subscribedAt: true },
    });
    return NextResponse.json({ subscribers });
  } catch (error) {
    console.error("[GET /api/events/notify]", error);
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const t = await getT();
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`events-notify:${ip}`, 5, 60_000))) {
    return NextResponse.json({ error: t("pages.api.tooMany") }, { status: 429 });
  }
  try {
    const { name, email, whatsapp, event, slug } = await jsonObject(req);

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: t("pages.api.invalidEmail") }, { status: 400 });
    }
    if (!name || typeof name !== "string" || name.trim().length < 1 || name.length > 100) {
      return NextResponse.json({ error: t("pages.api.invalidName") }, { status: 400 });
    }

    // Use slug as primary identifier so admin can filter reliably
    const source = slug
      ? `event-notify:${String(slug).slice(0, 80)}`
      : event
      ? `event-notify:${String(event).slice(0, 80)}`
      : "event-notify";

    const clean = email.toLowerCase().trim();
    const wa = typeof whatsapp === "string" ? whatsapp.trim().slice(0, 50) || null : null;
    const before = await prisma.newsletterSubscriber.findUnique({ where: { email: clean }, select: { active: true } });
    if (before && !before.active) {
      // Unsubscribed before: never switched back on by a form; its owner confirms by email.
      const { askToResubscribe } = await import("@/lib/newsletter/reconfirm");
      const { getLocale } = await import("@/lib/i18n/server");
      await askToResubscribe(clean, await getLocale());
      return NextResponse.json({ ok: true });
    }
    await prisma.newsletterSubscriber.upsert({
      where: { email: clean },
      update: { source, ...(wa ? { whatsapp: wa } : {}) },
      create: {
        email: clean,
        firstName: name.trim().slice(0, 100),
        whatsapp: wa,
        source,
        active: true,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[POST /api/events/notify]", error);
    return NextResponse.json({ error: t("pages.api.events.saveFailed") }, { status: 500 });
  }
}
