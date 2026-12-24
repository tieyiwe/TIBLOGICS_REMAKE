import { jsonObject } from "@/lib/http/body";
import { clientIp } from "@/lib/client-ip";
import { NextRequest, NextResponse, after } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit, isValidEmail } from "@/lib/require-admin";
import { ensureMonitorTables } from "@/lib/monitor/db";
import { freshMonitorLink } from "@/lib/monitor/token";
import { sendMonitorLinkEmail } from "@/lib/monitor/email";
import { getT } from "@/lib/i18n/server";

// "Email me my dashboard link."
//
// The answer is the same whether or not the address subscribes, so this
// cannot be used to find out who the customers are; the work happens after
// the response, so its timing tells nothing either. Each request replaces the
// link, which is also how a subscriber revokes one they shared by mistake.
// The old link only stops working once the email with the new one has gone:
// if the email fails, the link they have keeps opening the dashboard.

export async function POST(req: NextRequest) {
  const t = await getT();
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`monitor-link:${ip}`, 5, 3_600_000))) {
    return NextResponse.json({ error: t("tools.api.rateLimit") }, { status: 429 });
  }

  let email: unknown;
  try {
    ({ email } = await jsonObject(req));
  } catch {
    return NextResponse.json({ error: t("tools.api.invalidRequest") }, { status: 400 });
  }
  if (!isValidEmail(email)) return NextResponse.json({ error: t("tools.api.invalidEmail") }, { status: 400 });
  const clean = email.trim().toLowerCase();

  // Per address too, so one inbox cannot be flooded from many IPs.
  if (await checkRateLimit(`monitor-link:email:${clean}`, 3, 3_600_000)) {
    await ensureMonitorTables();
    const subs = await prisma.monitorSubscription.findMany({
      where: { email: clean, status: { in: ["active", "past_due", "canceled"] } },
      select: { id: true, siteUrl: true },
      take: 10,
    });
    if (subs.length > 0) {
      const fresh = subs.map((s) => ({ siteUrl: s.siteUrl, ...freshMonitorLink(s.id) }));
      after(async () => {
        try {
          await sendMonitorLinkEmail({ email: clean, links: fresh });
          await Promise.all(fresh.map((f) => f.commit()));
        } catch (err) {
          console.error("[monitor/link] email failed", err instanceof Error ? err.message : err);
        }
      });
    }
  }

  return NextResponse.json({ ok: true, message: t("tools.monitor.api.linkSent") });
}
