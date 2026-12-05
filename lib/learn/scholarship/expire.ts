import { randomUUID } from "crypto";
import prisma from "@/lib/prisma";
import { ensureScholarshipTables } from "./db";
import { deadlines } from "./service";
import { sendScholarshipExpired } from "./emails";
import { archiveCoupon } from "@/lib/promotions/stripe-ops";

// Scholarships that were never used expire for good (run first by the daily
// scholarship job, app/api/cron/scholarship):
//   offer    approved (emailed) but not accepted by its "accept by" date
//   unused   accepted, but no track chosen within "use it within" days
//   partial  some tracks chosen, the time to choose is over: the chosen
//            tracks stay theirs, the rest expire (one email; status stays)
// Each recipient gets one email per case (ScholarshipNotice). An expired
// award's link then says it expired; it cannot be edited or resent.

async function claim(scholarshipId: string, kind: string): Promise<boolean> {
  const n = await prisma.$executeRaw`
    INSERT INTO "ScholarshipNotice" ("id", "scholarshipId", "kind") VALUES (${randomUUID()}, ${scholarshipId}, ${kind})
    ON CONFLICT DO NOTHING`;
  return n > 0;
}

export interface ExpireResult {
  expired: number;
  emailed: number;
  failed: number;
}

export async function expireScholarships(opts: { deadline?: number; now?: Date } = {}): Promise<ExpireResult> {
  await ensureScholarshipTables();
  const now = opts.now ?? new Date();
  const stop = opts.deadline ?? Date.now() + 120_000;
  const r: ExpireResult = { expired: 0, emailed: 0, failed: 0 };

  const notify = async (id: string, kind: string, send: () => Promise<void>) => {
    if (!(await claim(id, `expired-${kind}`))) return;
    try {
      await send();
      r.emailed++;
    } catch (err) {
      r.failed++;
      // Not released: the award is expired either way; a retry tomorrow
      // could reach someone twice if the provider accepted it after all.
      console.error("[scholarship] expiry email", id, kind, err instanceof Error ? err.message : err);
    }
  };
  /** Sets the status only if it is still what we read (a learner may be accepting right now). */
  const expire = async (id: string, from: string, extra: object = {}) =>
    (await prisma.scholarship.updateMany({ where: { id, status: from, ...extra }, data: { status: "expired", expiredAt: now, updatedAt: now } })).count === 1;

  // 1. Offers never accepted.
  const offers = await prisma.scholarship.findMany({
    where: { status: "approved", offerExpiresAt: { lte: now } },
    select: { id: true, name: true, email: true, locale: true, offerExpiresAt: true },
    take: 500,
  });
  for (const o of offers) {
    if (Date.now() > stop) return r;
    if (!(await expire(o.id, "approved", { offerExpiresAt: { lte: now } }))) continue;
    r.expired++;
    await notify(o.id, "offer", () => sendScholarshipExpired({ email: o.email, name: o.name, locale: o.locale, kind: "offer", date: o.offerExpiresAt! }));
  }

  // 2. Accepted, and the time to choose tracks is over.
  const claimed = await prisma.scholarship.findMany({
    where: { status: "claimed", pickDays: { not: null }, claimedAt: { not: null } },
    select: { id: true, name: true, email: true, locale: true, studentId: true, claimedAt: true, pickDays: true, completeDays: true, trackCount: true, stripeCouponId: true },
    take: 2000,
  });
  const due = claimed.filter((s) => {
    const { pickBy } = deadlines(s);
    return pickBy && pickBy.getTime() <= now.getTime();
  });
  if (!due.length) return r;
  const [used, students, sent] = await Promise.all([
    prisma.scholarshipTrack.groupBy({ by: ["scholarshipId"], where: { scholarshipId: { in: due.map((s) => s.id) } }, _count: { _all: true } }),
    prisma.student.findMany({ where: { id: { in: due.map((s) => s.studentId!).filter(Boolean) } }, select: { id: true, name: true, email: true, locale: true } }),
    prisma.scholarshipNotice.findMany({ where: { scholarshipId: { in: due.map((s) => s.id) }, kind: "expired-partial" }, select: { scholarshipId: true } }),
  ]);
  const usedOf = new Map(used.map((u) => [u.scholarshipId, u._count._all]));
  const partialSent = new Set(sent.map((n) => n.scholarshipId));
  for (const s of due) {
    if (Date.now() > stop) return r;
    const n = usedOf.get(s.id) ?? 0;
    const st = students.find((x) => x.id === s.studentId);
    const to = { email: st?.email ?? s.email, name: st?.name || s.name, locale: st?.locale ?? s.locale };
    const pickBy = deadlines(s).pickBy!;
    if (n === 0) {
      // Never used: expire it, unless a track was chosen in the meantime.
      const ok = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Scholarship" WHERE "id" = ${s.id} FOR UPDATE`;
        if ((await tx.scholarshipTrack.count({ where: { scholarshipId: s.id } })) > 0) return false;
        return (await tx.scholarship.updateMany({ where: { id: s.id, status: "claimed" }, data: { status: "expired", expiredAt: now, updatedAt: now } })).count === 1;
      });
      if (!ok) continue;
      r.expired++;
      if (s.stripeCouponId) await archiveCoupon(s.stripeCouponId).catch((err) => console.error("[scholarship] coupon", s.id, err instanceof Error ? err.message : err));
      await notify(s.id, "unused", () => sendScholarshipExpired({ ...to, kind: "unused", date: pickBy }));
    } else if (n < s.trackCount && !partialSent.has(s.id)) {
      await notify(s.id, "partial", () => sendScholarshipExpired({ ...to, kind: "partial", date: pickBy, remaining: s.trackCount - n }));
    }
  }
  return r;
}
