import { NextRequest } from "next/server";
import { shareById } from "@/lib/agent-ready/share";
import { isLocale } from "@/lib/i18n/config";
import { shareCardImage } from "@/lib/agent-ready/share-card";

// The share card image: ?format=square (1080x1080) or wide (1200x630, the
// link preview); ?download=1 saves it. Public: it shows only the site and its score.

export const runtime = "nodejs";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "square" ? "square" : "wide";
  // "invite" (or a card that cannot be found): the invitation card, never an error.
  const card = id === "invite" ? null : await shareById(id);
  const lang = sp.get("lang");
  return shareCardImage(card, format, !!card && sp.get("download") === "1", isLocale(lang) ? lang : "en");
}
