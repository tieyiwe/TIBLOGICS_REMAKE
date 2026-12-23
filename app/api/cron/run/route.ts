import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { CronRunInProgressError, runDueJobs } from "@/lib/cron/in-process";
import { loadCronPlan } from "@/lib/cron/plan-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function authorized(req: NextRequest, secret: string | undefined): boolean {
  const presented = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!secret || !presented) return false;
  const a = Buffer.from(presented);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function run(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!authorized(req, secret)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await loadCronPlan().catch((err) => console.error("[cron/run] schedule not read, keeping the current one", err instanceof Error ? err.message : err));
  const port = Number(process.env.SERVE_PORT) || 5000;
  const base = `http://127.0.0.1:${port}`;
  const hourUtc = new Date().getUTCHours();

  try {
    const results = await runDueJobs(hourUtc, base, secret!);
    return NextResponse.json({ ok: true, hourUtc, results });
  } catch (err) {
    if (err instanceof CronRunInProgressError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 409 });
    }
    console.error("[cron/run] batch failed", err);
    return NextResponse.json({ ok: false, error: "Cron batch failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
