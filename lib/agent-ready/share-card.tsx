import { ImageResponse } from "next/og";
import { readFile } from "fs/promises";
import path from "path";
import { ogFonts } from "@/lib/og/brand-card";
import { translatorFor } from "@/lib/i18n/server";
import { shareCopy, type ShareCard } from "./share";

// The share card image (next/og): wide 1200x630 for link previews, square
// 1080x1080 for Instagram, WhatsApp status and downloads. Inline styles only;
// every element with more than one child needs display:flex.

const NAVY = "#0D1B2A";
const ORANGE = "#F47C20";
const GREEN = "#22C55E";
const AMBER = "#FBBF24";
const AI = ["ChatGPT", "Claude", "Gemini", "Perplexity", "Copilot"];

// Fixed confetti (same every time).
const CONFETTI: Array<[number, number, number, string, number]> = [
  [30, 9, 12, ORANGE, 20], [44, 6, 10, "#F472B6", -25], [58, 12, 9, GREEN, 40], [66, 8, 12, AMBER, 5],
  [76, 15, 10, "#60A5FA", -30], [86, 20, 14, "#A78BFA", 18], [95, 34, 9, "#F472B6", -8], [91, 56, 11, ORANGE, 22],
  [96, 72, 8, GREEN, -12], [3, 76, 9, AMBER, 35], [2, 30, 7, "#60A5FA", 10],
];

async function logo(): Promise<string | null> {
  try {
    return `data:image/png;base64,${(await readFile(path.join(process.cwd(), "public", "footer-logo-light.png"))).toString("base64")}`;
  } catch {
    return null;
  }
}

function ring(score: number, size: number, color: string): string {
  const r = 44;
  const c = 2 * Math.PI * r;
  const on = (Math.max(0, Math.min(100, score)) / 100) * c;
  return `data:image/svg+xml;base64,${Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">` +
      `<circle cx="50" cy="50" r="${r}" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.14)" stroke-width="8"/>` +
      `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${on} ${c}" transform="rotate(-90 50 50)"/>` +
      `</svg>`,
  ).toString("base64")}`;
}

const check = (color: string, s: number) =>
  `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="${color}"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`).toString("base64")}`;

/** card null: the invitation card (a link whose card cannot be found still shows something good). */
export async function shareCardImage(found: ShareCard | null, format: "wide" | "square", download: boolean, locale: ShareCard["locale"] = "en"): Promise<ImageResponse> {
  const invite = !found;
  const card: ShareCard = found ?? { id: "invite", host: "", score: 100, perfect: true, shop: false, locale, scannedAt: new Date() };
  const t = translatorFor(card.locale);
  const copy = invite
    ? { ...shareCopy(t, card), kicker: t("tools.agent.share.brandTag"), title: t("tools.agent.share.invite.title"), headline: t("tools.agent.share.invite.headline"), body: t("tools.agent.share.invite.body") }
    : shareCopy(t, card);
  const [fonts, mark] = await Promise.all([ogFonts(), logo()]);
  const square = format === "square";
  const W = square ? 1080 : 1200;
  const H = square ? 1080 : 630;
  const accent = card.perfect ? GREEN : AMBER;
  const ringSize = square ? 300 : 250;
  const hostSize = card.host.length > 30 ? (square ? 40 : 34) : card.host.length > 20 ? (square ? 50 : 42) : square ? 60 : 50;

  const scoreBlock = (
    <div style={{ display: "flex", position: "relative", width: ringSize, height: ringSize, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ring(card.score, ringSize, accent)} width={ringSize} height={ringSize} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: ringSize * 0.34, fontWeight: 700, color: "white", lineHeight: 1 }}>{invite ? "?" : card.score}</div>
        <div style={{ display: "flex", fontSize: ringSize * 0.075, color: "rgba(255,255,255,0.65)", marginTop: 6, letterSpacing: 2 }}>/ 100</div>
      </div>
    </div>
  );

  const text = (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, alignItems: square ? "center" : "flex-start", textAlign: square ? "center" : "left" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 18px", borderRadius: 999, background: card.perfect ? "rgba(34,197,94,0.16)" : "rgba(251,191,36,0.16)", border: `2px solid ${accent}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={check(accent, 26)} width={26} height={26} alt="" />
        <div style={{ display: "flex", fontSize: square ? 24 : 20, fontWeight: 700, letterSpacing: 2, color: accent }}>{copy.kicker.toUpperCase()}</div>
      </div>
      <div style={{ display: "flex", marginTop: 18, fontSize: invite ? (square ? 58 : 46) : square ? 72 : 60, fontWeight: 700, color: "white", lineHeight: 1.08 }}>{copy.title}</div>
      {!invite && <div style={{ display: "flex", marginTop: 12, fontSize: hostSize, fontWeight: 700, color: ORANGE, lineHeight: 1.1 }}>{card.host}</div>}
      <div style={{ display: "flex", marginTop: 8, fontSize: square ? 34 : 28, fontWeight: 700, color: "white", lineHeight: 1.2 }}>{copy.headline}</div>
      <div style={{ display: "flex", marginTop: 14, fontSize: square ? 26 : 21, color: "rgba(255,255,255,0.78)", lineHeight: 1.4, maxWidth: square ? 900 : 760 }}>{copy.body}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 18, justifyContent: square ? "center" : "flex-start" }}>
        {AI.map((name) => (
          <div key={name} style={{ display: "flex", padding: "6px 14px", borderRadius: 999, background: "rgba(255,255,255,0.10)", border: "1px solid rgba(255,255,255,0.22)", fontSize: square ? 22 : 18, fontWeight: 700, color: "white" }}>
            {name}
          </div>
        ))}
      </div>
    </div>
  );

  // The invitation: anyone who sees the card can test their own site.
  const invite_band = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, padding: square ? "26px 64px" : "20px 56px", background: ORANGE }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: square ? 32 : 27, fontWeight: 700, color: "white" }}>{copy.cta}</div>
        <div style={{ display: "flex", fontSize: square ? 22 : 19, color: "rgba(255,255,255,0.92)", marginTop: 2 }}>tiblogics.com/tools/ai-agent-ready</div>
      </div>
      <div style={{ display: "flex", padding: square ? "14px 26px" : "12px 22px", borderRadius: 14, background: NAVY, fontSize: square ? 26 : 22, fontWeight: 700, color: "white", flexShrink: 0 }}>{copy.ctaSub} →</div>
    </div>
  );
  const brand_row = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexDirection: square ? "row" : "row-reverse", padding: square ? "48px 64px 0" : "0 56px 26px" }}>
      {mark ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mark} height={square ? 46 : 38} alt="" style={{ objectFit: "contain" }} />
      ) : (
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: "white" }}>
          TIB<span style={{ color: ORANGE }}>LOGICS</span>
        </div>
      )}
      {square ? <div style={{ display: "flex", fontSize: 22, fontWeight: 700, letterSpacing: 3, color: "rgba(255,255,255,0.6)" }}>{t("tools.agent.share.brandTag").toUpperCase()}</div> : <div style={{ display: "flex" }} />}
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: `linear-gradient(135deg, ${NAVY} 0%, #132C52 55%, #1B3A6B 100%)`, fontFamily: "Instrument Sans, sans-serif", position: "relative" }}>
        {card.perfect &&
          CONFETTI.map(([x, y, s, color, rot], i) => (
            <div key={i} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: s, height: s * (i % 3 === 0 ? 2.2 : 1), borderRadius: i % 2 ? 999 : 2, background: color, opacity: 0.85, transform: `rotate(${rot}deg)`, display: "flex" }} />
          ))}
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 10, background: `linear-gradient(90deg, ${ORANGE}, ${accent})`, display: "flex" }} />
        {/* Wide (link previews): the invitation is on top, where X and
            LinkedIn never lay their title caption; the brand row sits at the
            bottom, the logo on the right. Square: brand on top, invitation
            at the bottom. */}
        {!square && invite_band}
        {square && brand_row}
        {/* Score and words */}
        <div style={{ display: "flex", flex: 1, flexDirection: square ? "column" : "row", alignItems: "center", justifyContent: "center", gap: square ? 34 : 48, padding: square ? "20px 64px" : "6px 56px" }}>
          {scoreBlock}
          {text}
        </div>
        {square && invite_band}
        {!square && brand_row}
      </div>
    ),
    {
      width: W,
      height: H,
      fonts,
      headers: {
        "Cache-Control": "public, max-age=600, s-maxage=3600",
        ...(download ? { "Content-Disposition": `attachment; filename="ai-agent-ready-${card.host.replace(/[^a-z0-9.-]/gi, "-")}-${card.score}${square ? "-square" : ""}.png"` } : {}),
      },
    },
  );
}
