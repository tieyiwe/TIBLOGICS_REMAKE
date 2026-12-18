import { NextRequest, NextResponse, after } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { getT } from "@/lib/i18n/server";
import { findCheckByToken, needsRun, viewOf } from "@/lib/answers/service";
import { runCheck } from "@/lib/answers/run";
import { emailIfReady } from "@/lib/answers/notify";

// A check's status and results, polled by the results page while it runs.
// The private token is the access; a stuck or unstarted run is resumed here
// (bounded by the attempts cap), and a finished full report's email is sent
// if it has not been yet.

export const maxDuration = 300;

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const t = await getT();
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`answers-status:${ip}`, 400, 600_000))) {
    return NextResponse.json({ error: t("tools.answers.err.rate") }, { status: 429, headers: NO_STORE });
  }
  const { token } = await params;
  const row = await findCheckByToken(token);
  if (!row) return NextResponse.json({ error: t("tools.answers.err.notFound") }, { status: 404, headers: NO_STORE });

  if (needsRun(row)) {
    after(() => runCheck(row.id, { token }).catch((err) => console.error("[answers/status] resume", row.id, err instanceof Error ? err.message : err)));
  } else if (row.kind === "full" && row.status === "done" && !row.emailedAt) {
    after(() => emailIfReady(row.id, token));
  }
  return NextResponse.json(viewOf(row), { headers: NO_STORE });
}
