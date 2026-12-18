import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getT } from "@/lib/i18n/server";
import { findPolicyByToken } from "@/lib/policy/access";
import { startPolicyGeneration } from "@/lib/policy/generate";
import { MAX_ATTEMPTS } from "@/lib/policy/config";

// "Try again" on a kit whose writing failed. Bounded by MAX_ATTEMPTS across
// every caller, so it cannot become an unlimited model spend. The writing
// runs after the response; the page refreshes until it is ready.
export const maxDuration = 300;

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const t = await getT();
  const { token } = await params;
  const row = await findPolicyByToken(token);
  if (!row) return NextResponse.json({ error: t("tools.policy.api.notFound") }, { status: 404 });
  if (row.status !== "failed") return NextResponse.json({ error: t("tools.policy.api.nothingToRetry") }, { status: 409 });
  if (row.attempts >= MAX_ATTEMPTS) return NextResponse.json({ error: t("tools.policy.api.byHand") }, { status: 409 });
  if (!(await checkRateLimit(`policy-retry:${row.id}`, 2, 600_000))) {
    return NextResponse.json({ error: t("tools.policy.api.wait") }, { status: 429 });
  }
  const outcome = await startPolicyGeneration(row.id, token);
  return NextResponse.json({ outcome }, { status: outcome === "started" || outcome === "busy" ? 202 : outcome === "ready" ? 200 : 409 });
}
