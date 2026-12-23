import { Prisma } from "@prisma/client";
import { ensureAgentReadyTables } from "@/lib/agent-ready/db";
import { ensureAnswersTables } from "@/lib/answers/db";
import { ensureCalculatorTables } from "@/lib/calculator/plan";
import { ensurePolicyTables } from "@/lib/policy/db";
import { ensureScannerColumns } from "@/lib/scanner/db";

// One-time sales of the paid tools, as one SQL source (src, id, at, cents,
// who, what), refunded ones left out. Today, Analytics and Finance all read
// this, so a new paid tool is added here once and no page forgets it.

export const TOOL_SOURCES = [
  { value: "scanner", label: "Website scanner reports" },
  { value: "calculator", label: "Calculator Full Plans" },
  { value: "agent_ready", label: "AI Agent Readiness" },
  { value: "answers", label: "AI Answer Tracker reports" },
  { value: "policies", label: "AI Policy Kits" },
] as const;

/** False when a table cannot be created; the caller then leaves tool sales out. */
export async function toolSalesReady(): Promise<boolean> {
  try {
    await Promise.all([ensureScannerColumns(), ensureCalculatorTables(), ensureAgentReadyTables(), ensureAnswersTables(), ensurePolicyTables()]);
    return true;
  } catch (err) {
    console.error("[tool-sales] tables", err instanceof Error ? err.message : err);
    return false;
  }
}

/** Rows with money only; use as `FROM (${TOOL_SALES}) t`. */
export const TOOL_SALES = Prisma.sql`
  SELECT 'scanner' AS src, "id", "unlockedAt" AS at, "amountPaid" AS cents, "email" AS who, 'Website scanner full report' AS what
    FROM "ScannerLead" WHERE "unlockSource" = 'paid' AND "amountPaid" > 0
  UNION ALL SELECT 'calculator', "id", "paidAt", "amountPaid", "email", 'Calculator Full Plan'
    FROM "CalculatorPass" WHERE "status" = 'paid' AND "amountPaid" > 0
  UNION ALL SELECT 'agent_ready', "id", "paidAt", "amountPaid", "email", 'AI Agent Readiness'
    FROM "AgentReadyScan" WHERE "amountPaid" > 0
  UNION ALL SELECT 'answers', "id", "paidAt", "amountPaid", "email", 'AI Answer Tracker full report'
    FROM "AnswerCheck" WHERE "amountPaid" > 0 AND "status" <> 'refunded'
  UNION ALL SELECT 'policies', "id", "paidAt", "amountPaid", "email", 'AI Policy Kit'
    FROM "AiPolicy" WHERE "amountPaid" > 0 AND "status" <> 'refunded'`;
