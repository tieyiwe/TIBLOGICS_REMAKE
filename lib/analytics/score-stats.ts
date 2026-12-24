import prisma from "@/lib/db/reports";
import { isOwnSite } from "@/lib/scanner/own";
import { ensureAgentReadyTables } from "@/lib/agent-ready/db";
import { ensureScannerColumns } from "@/lib/scanner/db";

// Analytics > Scans: how good websites are on their FIRST test, per scanner.
// One result per site: its first check by a visitor (not the team's scans,
// not a re-showing of an earlier result, not our own
// site), counted in the period when that first check happened. Then the
// average, the median and how many sites land in each score band; and, for
// sites measured again later (kit re-scans, report re-scans), the average
// before and after.

export const BANDS = [
  { key: "100", label: "100", min: 100, max: 100, color: "#15803D" },
  { key: "90", label: "90–99", min: 90, max: 99, color: "#22C55E" },
  { key: "80", label: "80–89", min: 80, max: 89, color: "#84CC16" },
  { key: "70", label: "70–79", min: 70, max: 79, color: "#EAB308" },
  { key: "60", label: "60–69", min: 60, max: 69, color: "#F59E0B" },
  { key: "50", label: "50–59", min: 50, max: 59, color: "#F97316" },
  { key: "0", label: "Below 50", min: 0, max: 49, color: "#DC2626" },
] as const;

export interface ScoreStats {
  sites: number;
  average: number | null;
  median: number | null;
  bands: Array<{ key: string; label: string; color: string; n: number; pct: number }>;
  /** 80 and above (share-card level). */
  atLeast80: { n: number; pct: number };
  /** Sites measured again later: average first score and latest score. */
  improved: { sites: number; before: number | null; after: number | null };
}

function summarise(rows: Array<{ host: string; first: number; latest: number | null }>): ScoreStats {
  const list = rows.filter((r) => !isOwnSite(r.host)).map((r) => ({ ...r, first: Math.max(0, Math.min(100, r.first)) }));
  const n = list.length;
  const scores = list.map((r) => r.first).sort((a, b) => a - b);
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  const median = n ? (n % 2 ? scores[(n - 1) / 2] : Math.round(((scores[n / 2 - 1] + scores[n / 2]) / 2) * 10) / 10) : null;
  const pct = (k: number) => (n ? Math.round((k / n) * 1000) / 10 : 0);
  const bands = BANDS.map((b) => {
    const k = scores.filter((s) => s >= b.min && s <= b.max).length;
    return { key: b.key, label: b.label, color: b.color, n: k, pct: pct(k) };
  });
  const top = scores.filter((s) => s >= 80).length;
  const again = list.filter((r) => r.latest != null);
  return {
    sites: n,
    average: avg(scores),
    median,
    bands,
    atLeast80: { n: top, pct: pct(top) },
    improved: { sites: again.length, before: avg(again.map((r) => r.first)), after: avg(again.map((r) => r.latest!)) },
  };
}

/** AI Agent Readiness: first visitor check of each site. */
export async function agentFirstScores(from: Date, to: Date): Promise<ScoreStats> {
  await ensureAgentReadyTables();
  const rows = await prisma.$queryRawUnsafe<Array<{ host: string; first: number; latest: number | null }>>(
    `WITH firsts AS (
       SELECT DISTINCT ON ("host") "host", "createdAt", COALESCE("firstScore", "score") AS first,
              CASE WHEN "rescans" > 0 THEN "score" END AS latest
       FROM "AgentReadyScan"
       WHERE "staff" = false AND "reusedFrom" IS NULL
       ORDER BY "host", "createdAt" ASC
     )
     SELECT "host", first::int AS first, latest::int AS latest FROM firsts WHERE "createdAt" >= $1 AND "createdAt" < $2`,
    from,
    to,
  );
  return summarise(rows);
}

/** Website scanner: first visitor scan of each site (overall score). */
export async function websiteFirstScores(from: Date, to: Date): Promise<ScoreStats> {
  await ensureScannerColumns();
  const rows = await prisma.$queryRawUnsafe<Array<{ host: string; first: number; latest: number | null }>>(
    `WITH firsts AS (
       SELECT DISTINCT ON ("domain") "id", "domain", "createdAt", "overallScore" AS first
       FROM "ScannerLead"
       WHERE "domain" IS NOT NULL AND "parentId" IS NULL AND "staff" = false
         AND COALESCE(("extra"->>'held')::boolean, false) = false
       ORDER BY "domain", "createdAt" ASC
     )
     SELECT f."domain" AS host, f.first::int AS first,
            (SELECT c."overallScore" FROM "ScannerLead" c WHERE c."parentId" = f."id" ORDER BY c."createdAt" DESC LIMIT 1)::int AS latest
     FROM firsts f WHERE f."createdAt" >= $1 AND f."createdAt" < $2`,
    from,
    to,
  );
  return summarise(rows);
}
