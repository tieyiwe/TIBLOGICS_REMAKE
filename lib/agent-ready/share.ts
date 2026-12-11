import { randomBytes } from "crypto";
import prisma from "@/lib/prisma";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { ensureAgentReadyTables } from "./db";
import type { AgentReadyScan } from "@prisma/client";

// Share card for a good AI agent readiness score (80 and above). The card has
// its own public id, never the report's token (the token opens the report,
// paid parts included). It shows only the site, the score and the message,
// and invites whoever sees it to test their own site: each share brings new
// visitors to the tool.

export const SHARE_MIN = 80;
const ID_RE = /^[A-Za-z0-9_-]{12,32}$/;

export const SHARE_UTM = "utm_source=agent-share&utm_medium=social&utm_campaign=score-card";

export interface ShareCard {
  id: string;
  host: string;
  score: number;
  perfect: boolean;
  shop: boolean;
  /** The sharer's language: the image is drawn in it. */
  locale: Locale;
  scannedAt: Date;
}

const isShop = (row: Pick<AgentReadyScan, "result">) => !!(row.result as { shop?: boolean } | null)?.shop;

/**
 * Creates (once) the share id of a report scoring 80+; null below. The card
 * keeps the score it is shared with; sharing again after a better re-scan
 * updates it (a lower one never replaces what was posted).
 */
export async function ensureShare(row: AgentReadyScan, locale: Locale): Promise<string | null> {
  if (row.score < SHARE_MIN) return null;
  await ensureAgentReadyTables();
  if (row.shareId) {
    if (row.shareScore == null || row.score > row.shareScore) await prisma.agentReadyScan.update({ where: { id: row.id }, data: { shareScore: row.score } });
    return row.shareId;
  }
  const id = randomBytes(12).toString("base64url");
  await prisma.agentReadyScan.updateMany({ where: { id: row.id, shareId: null }, data: { shareId: id, shareLocale: locale, sharedAt: new Date(), shareScore: row.score } });
  const now = await prisma.agentReadyScan.findUnique({ where: { id: row.id }, select: { shareId: true } });
  return now?.shareId ?? null;
}

/** A shared card (as it was shared), or null for an unknown id. */
export async function shareById(id: string): Promise<ShareCard | null> {
  if (!ID_RE.test(id)) return null;
  try {
    await ensureAgentReadyTables();
    const row = await prisma.agentReadyScan.findUnique({ where: { shareId: id } });
    const score = Math.min(100, row?.shareScore ?? row?.score ?? 0);
    if (!row || score < SHARE_MIN) return null;
    return {
      id,
      host: row.host,
      score,
      perfect: score >= 100,
      shop: isShop(row),
      locale: isLocale(row.shareLocale) ? row.shareLocale : isLocale(row.locale) ? row.locale : "en",
      scannedAt: row.updatedAt,
    };
  } catch (err) {
    console.error("[agent-ready/share]", err instanceof Error ? err.message : err);
    return null;
  }
}

export function countShareView(id: string): void {
  if (!ID_RE.test(id)) return;
  prisma.agentReadyScan.updateMany({ where: { shareId: id }, data: { shareViews: { increment: 1 } } }).catch(() => {});
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/** The words of a card, in one language. */
export function shareCopy(t: T, c: Pick<ShareCard, "host" | "score" | "perfect" | "shop">) {
  const k = c.perfect ? "perfect" : "almost";
  const vars = { host: c.host, score: c.score };
  return {
    kicker: t(`tools.agent.share.${k}.kicker`),
    title: t(`tools.agent.share.${k}.title`, vars),
    headline: t(`tools.agent.share.${k}.headline`, vars),
    body: t(`tools.agent.share.${k}.${c.shop ? "bodyShop" : "body"}`, vars),
    cta: t("tools.agent.share.cta"),
    ctaSub: t("tools.agent.share.ctaSub"),
    /** The text that goes with the link on social media. */
    post: t(`tools.agent.share.${k}.post`, vars),
  };
}

export const shareUrl = (site: string, id: string) => `${site}/tools/ai-agent-ready/s/${id}`;
export const shareImageUrl = (id: string, format: "wide" | "square" = "wide") => `/api/tools/agent-ready/share/${id}/image${format === "square" ? "?format=square" : ""}`;
