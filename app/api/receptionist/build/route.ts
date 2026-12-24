import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { clientIp } from "@/lib/client-ip";
import { checkMemoryRateLimit, checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { checkSiteUrl } from "@/lib/receptionist/crawl";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { AssistantName, EMPTY_SETTINGS } from "@/lib/receptionist/knowledge";
import { ensureReceptionistTables } from "@/lib/receptionist/db";
import { buildBot } from "@/lib/receptionist/build";
import { BUILDS_PER_IP_DAY, dailyBuildCap, RECEPTIONIST_PATH } from "@/lib/receptionist/config";
import { hashIp, hashManageToken, newManageToken, newPublicId } from "@/lib/receptionist/token";
import { randomUUID } from "crypto";

// POST { url, businessName?, assistantName?, locale, ownerEmail? }: starts building an
// assistant from a website. Answers at once with the public id (for the demo
// chat and status polling) and the private manage link; the build runs after
// the response. 3 builds per visitor address per day, and a site-wide daily
// cap (RECEPTIONIST_DAILY_BUILD_CAP, default 100).

export const maxDuration = 300;

const Body = z.object({
  url: z.string().trim().min(3).max(500),
  businessName: z
    .string()
    .max(120)
    .optional()
    .default("")
    .transform((s) => s.replace(/[\u0000-\u001f\u007f<>]+/g, " ").trim()),
  assistantName: AssistantName.optional().default(""),
  locale: z.enum(["en", "fr"]).default("en"),
  ownerEmail: z.union([z.literal(""), z.string().trim().toLowerCase().max(200).email()]).optional().default(""),
});

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const t = translatorFor(await getLocale());
  const ip = clientIp(req.headers);
  // Attempts, valid or not (each looks up a domain name).
  if (!checkMemoryRateLimit(`rcp-build-try:${ip}`, 30, 3_600_000)) {
    return NextResponse.json({ error: t("tools.rcp.err.slowDown") }, { status: 429 });
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const emailIssue = parsed.error.issues.some((i) => i.path[0] === "ownerEmail");
    return NextResponse.json({ error: t(emailIssue ? "tools.rcp.err.email" : "tools.rcp.err.url") }, { status: 400 });
  }
  const { url, businessName, assistantName, locale, ownerEmail } = parsed.data;

  const target = await checkSiteUrl(url);
  if (!target.ok) {
    return NextResponse.json({ error: t(target.reason === "private" ? "tools.rcp.err.private" : "tools.rcp.err.url") }, { status: 400 });
  }

  if (!(await checkRateLimit(`rcp-build:${ip}`, BUILDS_PER_IP_DAY, 86_400_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.buildLimit", { n: BUILDS_PER_IP_DAY }) }, { status: 429 });
  }
  if (!(await checkRateLimit("rcp-build:global", dailyBuildCap(), 86_400_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.busy") }, { status: 503 });
  }

  await ensureReceptionistTables();
  const token = newManageToken();
  const bot = await prisma.receptionistBot.create({
    data: {
      id: randomUUID(),
      publicId: newPublicId(),
      manageHash: hashManageToken(token),
      status: "building",
      plan: "demo",
      locale,
      website: target.url.toString().slice(0, 500),
      domain: target.url.hostname.toLowerCase().replace(/^www\./, "").slice(0, 253),
      businessName: businessName || null,
      ...(assistantName ? { settings: { ...EMPTY_SETTINGS, name: assistantName } } : {}),
      ownerEmail: ownerEmail || null,
      ipHash: hashIp(ip),
    },
    select: { id: true, publicId: true },
  });

  after(() => buildBot(bot.id, { token }));

  return NextResponse.json({ publicId: bot.publicId, managePath: `${RECEPTIONIST_PATH}/m/${token}` });
}
