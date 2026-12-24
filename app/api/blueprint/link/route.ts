import { jsonObject } from "@/lib/http/body";
import { clientIp } from "@/lib/client-ip";
import { NextRequest, NextResponse, after } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit, isValidEmail } from "@/lib/require-admin";
import { ensureBlueprintTables } from "@/lib/blueprint/db";
import { freshBlueprintLink } from "@/lib/blueprint/token";
import { sendBlueprintLinkEmail } from "@/lib/blueprint/email";
import { getT } from "@/lib/i18n/server";

// Email a fresh link to every paid blueprint for an address. Same answer
// whether or not there are any, and the work happens after the response so
// its timing tells nothing. The old links are retired only once the email
// with the new ones has gone: if it fails, the links they have keep working.
export async function POST(req: NextRequest) {
  const t = await getT();
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`blueprint-link:${ip}`, 5, 3_600_000))) {
    return NextResponse.json({ error: t("tools.api.rateLimit") }, { status: 429 });
  }
  const { email } = await jsonObject(req);
  if (!isValidEmail(email)) return NextResponse.json({ error: t("tools.api.invalidEmail") }, { status: 400 });
  const clean = email.trim().toLowerCase();

  if (await checkRateLimit(`blueprint-link:email:${clean}`, 3, 3_600_000)) {
    await ensureBlueprintTables();
    const rows = await prisma.blueprint.findMany({
      where: { email: clean, status: { not: "draft" } },
      select: { id: true, company: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    if (rows.length) {
      const fresh = rows.map((r) => ({ company: r.company, ...freshBlueprintLink(r.id) }));
      after(async () => {
        try {
          await sendBlueprintLinkEmail({ email: clean, links: fresh });
          await Promise.all(fresh.map((f) => f.commit()));
        } catch (err) {
          console.error("[blueprint/link]", err instanceof Error ? err.message : err);
        }
      });
    }
  }
  return NextResponse.json({ ok: true, message: t("tools.bp.api.linkSent") });
}
