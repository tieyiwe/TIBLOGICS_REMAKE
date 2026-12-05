import { NextRequest, NextResponse } from "next/server";
import { shareById } from "@/lib/agent-ready/share";
import { shareCardImage } from "@/lib/agent-ready/share-card";

// The share card image: ?format=square (1080x1080) or wide (1200x630, the
// link preview); ?download=1 saves it. Public: it shows only the site and its score.

export const runtime = "nodejs";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const card = await shareById((await params).id);
  if (!card) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const sp = req.nextUrl.searchParams;
  return shareCardImage(card, sp.get("format") === "square" ? "square" : "wide", sp.get("download") === "1");
}
