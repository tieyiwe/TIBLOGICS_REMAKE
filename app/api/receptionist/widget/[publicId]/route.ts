import { NextRequest, NextResponse } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { checkMemoryRateLimit } from "@/lib/rate-limit";
import { widgetConfig } from "@/lib/receptionist/widget";

// GET ?lang=: may the chat button show on this website, and how should it
// look (lib/receptionist/widget.ts). Read by embed.js from the customers'
// sites, so any origin may read it; it only holds what visitors see anyway.

const CORS = { "Access-Control-Allow-Origin": "*", Vary: "Origin" };

export async function GET(req: NextRequest, { params }: { params: Promise<{ publicId: string }> }) {
  if (!checkMemoryRateLimit(`rcp-widget:${clientIp(req.headers)}`, 300, 600_000)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: CORS });
  }
  const { publicId } = await params;
  let host: string | null = null;
  try {
    const o = req.headers.get("origin");
    host = o ? new URL(o).hostname : null;
  } catch {
    host = null; // "null" origins (sandboxed frames)
  }
  try {
    const config = await widgetConfig(publicId, host, req.nextUrl.searchParams.get("lang"));
    return NextResponse.json(config, {
      headers: { ...CORS, "Cache-Control": config.show ? "public, max-age=300" : "no-store" },
    });
  } catch (err) {
    console.error("[receptionist/widget]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Unavailable" }, { status: 503, headers: { ...CORS, "Cache-Control": "no-store" } });
  }
}
