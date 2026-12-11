import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requireAdmin } from "@/lib/require-admin";
import { parseFilters } from "@/lib/analytics/filters";
import { dashboardData, permitted } from "@/lib/analytics/dashboard";

// Admin > Analytics > Dashboard: the data of the widgets asked for (?w=a,b,c)
// for the date range (?range= or ?from=&to=). Staff only; each widget is
// computed only if the viewer has its access (lib/analytics/dashboard.ts).

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const viewer = (await getServerSession(authOptions))?.user ?? null;
  if (!permitted(viewer).length) return NextResponse.json({ error: "No analytics access" }, { status: 403 });
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const ids = (req.nextUrl.searchParams.get("w") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 60);
  const data = await dashboardData(parseFilters(sp, { range: 30 }), ids, viewer);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
