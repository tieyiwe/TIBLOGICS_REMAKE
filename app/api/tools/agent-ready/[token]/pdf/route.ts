import { NextResponse } from "next/server";
import { isScannerStaff } from "@/lib/scanner/staff";
import { getLocale } from "@/lib/i18n/server";
import { scanByToken } from "@/lib/agent-ready/service";
import { agentPdf, agentPdfName } from "@/lib/agent-ready/pdf";

// The branded PDF: the report (report buyers) or the fix guide (kit buyers).

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const row = await scanByToken((await params).token);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const staff = await isScannerStaff();
  const tier = staff ? "kit" : row.tier;
  if (tier === "free") return NextResponse.json({ error: "Not included" }, { status: 403 });
  const kit = tier === "kit";
  const pdf = await agentPdf(row, { kit, locale: await getLocale() });
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${agentPdfName(row, kit)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
