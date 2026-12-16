import { NextRequest, NextResponse, after } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { assertAiBudget, isAiBudgetError } from "@/lib/claude";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { CheckInput } from "@/lib/answers/schema";
import { FREE_PER_IP_PER_DAY } from "@/lib/answers/config";
import { createFreeCheck } from "@/lib/answers/service";
import { runCheck } from "@/lib/answers/run";

// AI Answer Tracker, free check: POST { business, website?, location,
// category, question } answers { token } at once; the check runs after the
// response and the results page polls GET /api/tools/ai-answers/<token>.
// 3 checks per visitor address a day, a site-wide daily cap, and a recent
// identical check is shown again instead of asking the assistants twice.

export const maxDuration = 300;

const FIELDS = ["business", "website", "location", "category", "question"];

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const locale = await getLocale();
  const t = translatorFor(locale);
  const ip = clientIp(req.headers);

  // A cheap burst limit before any work; the daily allowance is spent only on a valid request.
  if (!(await checkRateLimit(`answers-burst:${ip}`, 20, 600_000))) {
    return NextResponse.json({ error: t("tools.answers.err.rate") }, { status: 429 });
  }
  const parsed = CheckInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = String(issue?.path?.[0] ?? "");
    const key = FIELDS.includes(field) ? field : "generic";
    return NextResponse.json({ error: t(`tools.answers.err.field.${key}`), field: key }, { status: 400 });
  }

  try {
    await assertAiBudget("answers-ask");
  } catch (err) {
    if (isAiBudgetError(err)) return NextResponse.json({ error: t("tools.answers.err.budget"), code: "budget" }, { status: 503 });
    throw err;
  }

  if (!(await checkRateLimit(`answers-check:${ip}`, FREE_PER_IP_PER_DAY, 86_400_000))) {
    return NextResponse.json({ error: t("tools.answers.err.daily", { n: FREE_PER_IP_PER_DAY }), code: "daily" }, { status: 429 });
  }

  try {
    const out = await createFreeCheck(parsed.data, { locale, ip });
    if (!out.ok) return NextResponse.json({ error: t("tools.answers.err.cap"), code: "cap" }, { status: 503 });
    if (!out.reused) {
      const id = out.id;
      after(() => runCheck(id).catch((err) => console.error("[answers/check] run", id, err instanceof Error ? err.message : err)));
    }
    return NextResponse.json({ token: out.token, reused: out.reused });
  } catch (err) {
    console.error("[answers/check]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: t("tools.answers.err.generic") }, { status: 500 });
  }
}
