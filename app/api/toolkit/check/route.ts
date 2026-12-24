import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireToolkit } from "@/lib/toolkit/guard-request";
import { releaseRun, reserveRun } from "@/lib/toolkit/access";
import { deepReview, ModelDeclinedError } from "@/lib/toolkit/ai";
import { scanText, dedupe } from "@/lib/toolkit/guard/scan";
import { MAX_TEXT } from "@/lib/toolkit/config";
import { VERTICAL_LABELS, type Vertical } from "@/lib/toolkit/guard/rules";
import { getLocale, translatorFor } from "@/lib/i18n/server";

// Compliance Guard on any text. The rule check is instant and unmetered; a
// deep check adds the model's review and counts as one run.
//
// The phrase rules match English wording. The deep check reads any language
// and explains its findings in the visitor's language.

export const maxDuration = 90;

export async function POST(req: NextRequest) {
  const gate = await requireToolkit();
  if (gate.error) return gate.error;
  const { student, plan } = gate.access;
  const locale = await getLocale();
  const t = translatorFor(locale);

  if (!(await checkRateLimit(`toolkit-check:${student.id}`, 60, 60_000))) {
    return NextResponse.json({ error: t("toolkit.api.slowDown") }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text : "";
  if (!text.trim()) return NextResponse.json({ error: t("toolkit.api.pasteText") }, { status: 400 });
  if (text.length > MAX_TEXT) return NextResponse.json({ error: t("toolkit.api.tooLong", { n: MAX_TEXT.toLocaleString(locale) }) }, { status: 400 });
  const vertical = (typeof body.vertical === "string" && body.vertical in VERTICAL_LABELS ? body.vertical : "general") as Vertical;
  const deep = body.deep === true;

  let findings = scanText(text, vertical);
  const title = `${deep ? "Deep check" : "Check"} · ${VERTICAL_LABELS[vertical]}`;

  if (deep) {
    // A review that fails is not counted against the plan, so retries are capped here.
    if (!(await checkRateLimit(`toolkit-deep:${student.id}`, 30, 60 * 60_000))) {
      return NextResponse.json({ error: t("toolkit.api.slowDown") }, { status: 429 });
    }
    // The run is taken before the model is called and given back if the
    // review fails: checks sent at the same time cannot pass the monthly cap.
    const held = await reserveRun(student.id, plan!.monthlyRuns, { kind: "deep-check", title, input: text });
    if (!held) {
      return NextResponse.json({ error: t("toolkit.api.deepLimit", { n: plan!.monthlyRuns }) }, { status: 429 });
    }
    const profile = await prisma.toolkitProfile.findUnique({ where: { studentId: student.id } });
    let usage;
    try {
      const review = await deepReview(text, vertical, profile, locale);
      findings = dedupe([...findings, ...review.findings]);
      usage = review.usage;
    } catch (err) {
      await releaseRun(held.id);
      if (err instanceof ModelDeclinedError) {
        return NextResponse.json({ error: t("toolkit.api.declinedReview") }, { status: 422 });
      }
      console.error("[toolkit/check]", err instanceof Error ? err.message : err);
      return NextResponse.json({ error: t("toolkit.api.deepFailed"), findings }, { status: 502 });
    }
    await prisma.toolkitRun.update({
      where: { id: held.id },
      data: { findings: JSON.parse(JSON.stringify(findings)), inputTokens: usage.inputTokens, outputTokens: usage.outputTokens },
    });
    return NextResponse.json({ findings, runsLeft: Math.max(0, plan!.monthlyRuns - held.used) });
  }

  await prisma.toolkitRun.create({
    data: { studentId: student.id, kind: "check", title, input: text, output: "", findings: JSON.parse(JSON.stringify(findings)) },
  });

  return NextResponse.json({ findings, runsLeft: null });
}
