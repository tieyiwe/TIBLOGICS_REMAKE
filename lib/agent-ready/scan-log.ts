import prisma from "@/lib/prisma";
import { writeScanLog, type ScanOutcome } from "@/lib/analytics/scan-log";

// Every AI Agent Readiness check goes in the admin Scan log (with the other
// scanners): the site, the outcome, who and where (when there is a visitor),
// and the scan's row so admin can open it. Never throws, never blocks.

export async function logAgentScan(input: {
  url: string;
  host?: string | null;
  outcome: ScanOutcome;
  errorCode?: string | null;
  token?: string | null;
  staff?: boolean;
  locale?: string | null;
  from?: string | null;
  headers?: Headers | null;
}): Promise<void> {
  try {
    const row = input.token ? await prisma.agentReadyScan.findUnique({ where: { token: input.token }, select: { id: true, host: true } }) : null;
    await writeScanLog({
      tool: "agent-ready",
      url: input.url,
      domain: row?.host ?? input.host ?? null,
      outcome: input.outcome,
      errorCode: input.errorCode ?? null,
      leadId: row?.id ?? null,
      staff: !!input.staff,
      locale: input.locale ?? null,
      from: input.from ?? null,
      headers: input.headers ?? null,
    });
  } catch (err) {
    console.error("[agent-ready/scan-log]", err instanceof Error ? err.message : err);
  }
}
