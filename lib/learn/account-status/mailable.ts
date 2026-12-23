import prisma from "@/lib/prisma";
import { ensureAccountTables } from "./db";

/**
 * Which of these learners must not be written to: suspended, blocked or
 * deleted. The scheduled emails (reminders, cohorts, live sessions) ask here.
 */
export async function lockedOutIds(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  await ensureAccountTables();
  const rows = await prisma.learnerAccount.findMany({
    where: {
      studentId: { in: ids },
      OR: [
        { status: { in: ["blocked", "deleted"] } },
        { status: "suspended", OR: [{ suspendedUntil: null }, { suspendedUntil: { gt: new Date() } }] },
      ],
    },
    select: { studentId: true },
  });
  return new Set(rows.map((r) => r.studentId));
}
