import { createHmac, randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getT } from "@/lib/i18n/server";
import { ensurePolicyTables } from "@/lib/policy/db";
import { AnswersSchema, FIELD_OF } from "@/lib/policy/answers";
import { buildPreview } from "@/lib/policy/preview";
import { hashToken, newToken } from "@/lib/policy/token";
import { PREVIEWS_PER_DAY } from "@/lib/policy/config";

// AI Policy Kit: POST the answers, get the free preview's private token. No
// model call: the preview is computed in code. 10 previews per visitor
// address per day, and a site-wide ceiling against floods.

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const t = await getT();
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`policy-preview:${ip}`, PREVIEWS_PER_DAY, 86_400_000))) {
    return NextResponse.json({ error: t("tools.policy.api.rate") }, { status: 429 });
  }
  if (!(await checkRateLimit("policy-preview:global", 2000, 86_400_000))) {
    return NextResponse.json({ error: t("tools.policy.api.busy") }, { status: 503 });
  }

  const body = await req.json().catch(() => null);
  // Honeypot: a field people never see. Bots that fill it get a polite no.
  if (body && typeof body === "object" && typeof (body as { website?: unknown }).website === "string" && (body as { website: string }).website.trim()) {
    return NextResponse.json({ error: t("tools.policy.api.invalid") }, { status: 400 });
  }
  const parsed = AnswersSchema.safeParse(body);
  if (!parsed.success) {
    const field = FIELD_OF[String(parsed.error.issues[0]?.path[0] ?? "")];
    return NextResponse.json({ error: field ? t(`tools.policy.err.${field}`) : t("tools.policy.api.invalid"), field: field ?? null }, { status: 400 });
  }
  const answers = parsed.data;
  const preview = buildPreview(answers);

  await ensurePolicyTables();
  const token = newToken();
  const ipHash = createHmac("sha256", process.env.NEXTAUTH_SECRET ?? "tiblogics-policy").update(ip).digest("base64url").slice(0, 32);
  await prisma.aiPolicy.create({
    data: {
      id: randomUUID(),
      tokenHash: hashToken(token),
      status: "preview",
      locale: answers.locale,
      orgName: answers.orgName,
      email: answers.email,
      answers: JSON.parse(JSON.stringify(answers)),
      preview: JSON.parse(JSON.stringify(preview)),
      ipHash,
    },
  });
  return NextResponse.json({ token });
}
