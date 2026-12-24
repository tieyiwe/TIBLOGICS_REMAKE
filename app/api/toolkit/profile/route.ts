import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getStudent } from "@/lib/learn/session";
import { ensureToolkitTables } from "@/lib/toolkit/db";
import { VERTICAL_LABELS } from "@/lib/toolkit/guard/rules";
import { getT } from "@/lib/i18n/server";

// The business profile. Editable by any signed-in account, so it can be set
// up before subscribing; only used by the paid routes.

const FIELDS = ["businessName", "location", "audience", "offer", "voice", "differentiators", "compliance"] as const;
const LIMITS: Record<(typeof FIELDS)[number], number> = {
  businessName: 120, location: 120, audience: 600, offer: 600, voice: 300, differentiators: 600, compliance: 800,
};

export async function PUT(req: NextRequest) {
  const t = await getT();
  const student = await getStudent();
  if (!student) return NextResponse.json({ error: t("toolkit.api.signIn") }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: t("toolkit.api.invalid") }, { status: 400 });

  const data: Record<string, string> = {};
  for (const f of FIELDS) {
    const v = body[f];
    if (v === undefined) continue;
    // Field names as the form labels them (toolkit.profile.<field>).
    if (typeof v !== "string") return NextResponse.json({ error: t("toolkit.api.invalidField", { field: t(`toolkit.profile.${f}`) }) }, { status: 400 });
    if (v.length > LIMITS[f]) return NextResponse.json({ error: t("toolkit.api.fieldTooLong", { field: t(`toolkit.profile.${f}`), n: LIMITS[f] }) }, { status: 400 });
    data[f] = v.trim();
  }
  if (body.vertical !== undefined) {
    if (typeof body.vertical !== "string" || !Object.hasOwn(VERTICAL_LABELS, body.vertical)) return NextResponse.json({ error: t("toolkit.api.unknownIndustry") }, { status: 400 });
    data.vertical = body.vertical;
  }

  await ensureToolkitTables();
  const save = () =>
    prisma.toolkitProfile.upsert({
      where: { studentId: student.id },
      create: { studentId: student.id, ...data },
      update: data,
    });
  // Two first saves at once can collide on the new row; the second then updates it.
  const profile = await save().catch(save);
  return NextResponse.json({ ok: true, profile });
}
