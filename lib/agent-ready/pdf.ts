import { PDFDocument, PDFString, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { AgentReadyScan } from "@prisma/client";
import { SITE_URL } from "@/lib/seo/site";
import { PAID_SUPPORT_EMAIL } from "@/lib/payments/support";
import type { Locale } from "@/lib/i18n/config";
import { translatorFor } from "@/lib/i18n/server";
import { BLUE, GREEN, H, INK, M, MUTED, NAVY, ORANGE, RED, W, Writer, safe, scoreColor } from "@/lib/scanner/pdf";
import type { AgentScan, Area, Status } from "./scan";
import { fixGuide, guidePlatform, KIT_FILES } from "./kit";
import { checkText, friendlyVars } from "./text";
import { helpEmail, helpPhone } from "./prices";
import { AGENT_PATH } from "./service";

// The buyer's document, branded like the website scanner's report:
//   report  results of every check and AI agent
//   kit     the same, then the fix guide for their platform, step by step,
//           and how to use each attached file
// Sent with the purchase email (lib/agent-ready/email.ts) and downloadable
// from the report page.

const AREAS: Area[] = ["access", "read", "data", "guide"];
const MARK: Record<Status, { label: string; color: ReturnType<typeof rgb> }> = {
  pass: { label: "OK", color: GREEN },
  warn: { label: "!", color: ORANGE },
  fail: { label: "X", color: RED },
  info: { label: "i", color: BLUE },
};

const SITE = (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com").replace(/\/$/, "");

/** A clickable area on the page (opens a web page, an email or a text message). */
function link(doc: PDFDocument, w: Writer, x: number, y: number, width: number, height: number, url: string) {
  const annot = doc.context.obj({
    Type: "Annot",
    Subtype: "Link",
    Rect: [x, y, x + width, y + height],
    Border: [0, 0, 0],
    A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
  });
  w.page.node.addAnnot(doc.context.register(annot));
}

/**
 * "No tech team? We'll do it for you": a navy box with buttons to book a
 * call, email us or text us, each with the message already written.
 */
function helpBox(doc: PDFDocument, w: Writer, font: PDFFont, bold: PDFFont, row: AgentReadyScan, t: (k: string, v?: Record<string, string | number>) => string) {
  const email = helpEmail();
  const phone = helpPhone();
  const digits = phone.replace(/[^0-9+]/g, "");
  const message = t("tools.agent.pdf.helpMessage", { host: row.host });
  const report = `${SITE}${AGENT_PATH}/r/${row.token}`;
  const buttons = [
    { label: t("tools.agent.pdf.helpBook"), url: `${SITE_URL}/book?topic=ai-agent-readiness` },
    { label: t("tools.agent.pdf.helpEmail"), url: `mailto:${email}?subject=${encodeURIComponent(message)}&body=${encodeURIComponent(`${message}\n${report}\n\n`)}` },
    ...(digits ? [{ label: t("tools.agent.pdf.helpText"), url: `sms:${digits}?&body=${encodeURIComponent(message)}` }] : []),
  ];
  const pad = 20;
  const inner = W - 2 * M - 2 * pad;
  const titleLines = w.lines(t("tools.agent.pdf.helpTitle"), 15, inner, bold);
  const bodyLines = w.lines(t("tools.agent.pdf.helpBody"), 10.5, inner);
  const alt = [t("tools.agent.pdf.helpOr", { email }), ...(digits ? [t("tools.agent.pdf.helpOrText", { phone })] : [])];
  // Buttons in rows that fit the box
  const bh = 30;
  const widths = buttons.map((b) => bold.widthOfTextAtSize(safe(b.label), 11) + 32);
  const rows: number[][] = [[]];
  let used = 0;
  widths.forEach((bw, i) => {
    if (used && used + 10 + bw > inner) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push(i);
    used += (used ? 10 : 0) + bw;
  });
  const height = pad + titleLines.length * 20 + 6 + bodyLines.length * 15 + 12 + rows.length * (bh + 10) + alt.length * 13 + pad;
  w.need(height + 16);
  w.y -= 10;
  const top = w.y;
  w.page.drawRectangle({ x: M, y: top - height, width: W - 2 * M, height, color: NAVY });
  w.page.drawRectangle({ x: M, y: top - 4, width: W - 2 * M, height: 4, color: ORANGE });
  let y = top - pad;
  for (const l of titleLines) {
    w.page.drawText(l, { x: M + pad, y: y - 15, size: 15, font: bold, color: rgb(1, 1, 1) });
    y -= 20;
  }
  y -= 6;
  for (const l of bodyLines) {
    w.page.drawText(l, { x: M + pad, y: y - 10.5, size: 10.5, font, color: rgb(0.85, 0.89, 0.94) });
    y -= 15;
  }
  y -= 12;
  for (const r of rows) {
    let x = M + pad;
    for (const i of r) {
      const bw = widths[i];
      w.page.drawRectangle({ x, y: y - bh, width: bw, height: bh, color: ORANGE });
      w.page.drawText(safe(buttons[i].label), { x: x + 16, y: y - bh / 2 - 4, size: 11, font: bold, color: rgb(1, 1, 1) });
      link(doc, w, x, y - bh, bw, bh, buttons[i].url);
      x += bw + 10;
    }
    y -= bh + 10;
  }
  for (const l of alt) {
    w.page.drawText(safe(l), { x: M + pad, y: y - 9.5, size: 9.5, font, color: rgb(0.98, 0.66, 0.42) });
    y -= 13;
  }
  w.y = top - height - 12;
  w.text(t("tools.support.line", { email: PAID_SUPPORT_EMAIL }), { size: 9.5, color: MUTED });
}

export function agentPdfName(row: Pick<AgentReadyScan, "host" | "score">, kit: boolean): string {
  return `TIBLOGICS-AI-agent-${kit && row.score < 100 ? "fix-guide" : "report"}-${row.host.replace(/[^a-z0-9.-]/gi, "-")}.pdf`;
}

export async function agentPdf(row: AgentReadyScan, opts: { kit: boolean; locale: Locale }): Promise<Buffer> {
  const t = translatorFor(opts.locale);
  const scan = row.result as unknown as AgentScan;
  const doc = await PDFDocument.create();
  const title = t(opts.kit ? "tools.agent.pdf.kitTitle" : "tools.agent.pdf.reportTitle");
  doc.setTitle(safe(`${title}: ${row.host}`));
  doc.setAuthor("TIBLOGICS");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const date = new Intl.DateTimeFormat(opts.locale, { dateStyle: "long" }).format(new Date(scan.scannedAt));
  const w = new Writer(doc, font, bold, `TIBLOGICS · ${title} · ${row.host} · ${date} · tiblogics.com`);

  // Cover band
  w.page.drawRectangle({ x: 0, y: H - 200, width: W, height: 194, color: NAVY });
  w.page.drawText("TIB", { x: M, y: H - 60, size: 20, font: bold, color: rgb(1, 1, 1) });
  w.page.drawText("LOGICS", { x: M + bold.widthOfTextAtSize("TIB", 20), y: H - 60, size: 20, font: bold, color: ORANGE });
  w.page.drawText(safe(t("tools.agent.name")).toUpperCase(), { x: M, y: H - 86, size: 9, font: bold, color: ORANGE });
  w.page.drawText(safe(title), { x: M, y: H - 116, size: 24, font: bold, color: rgb(1, 1, 1) });
  w.page.drawText(safe(scan.url).slice(0, 70), { x: M, y: H - 140, size: 12, font, color: rgb(0.8, 0.85, 0.92) });
  w.page.drawText(safe(t("tools.agent.r.scanned", { date })), { x: M, y: H - 160, size: 10, font, color: rgb(0.7, 0.76, 0.84) });
  w.page.drawCircle({ x: W - M - 44, y: H - 110, size: 40, color: rgb(1, 1, 1) });
  const sc = `${scan.score}`;
  w.page.drawText(sc, { x: W - M - 44 - bold.widthOfTextAtSize(sc, 26) / 2, y: H - 118, size: 26, font: bold, color: scoreColor(scan.score) });
  w.page.drawText("/100", { x: W - M - 54, y: H - 134, size: 8, font, color: MUTED });
  w.y = H - 226;

  w.text(t(`tools.agent.verdict.${scan.verdict}`), { size: 15, bold: true, color: scoreColor(scan.score), gap: 2 });
  w.text(t(`tools.agent.verdict.${scan.verdict}.body`), { size: 10.5, gap: 10 });

  // How to use this document
  if (opts.kit) {
    w.heading(t("tools.agent.pdf.howTitle"));
    for (const n of [1, 2, 3]) w.text(`${n}. ${t(`tools.agent.pdf.how${n}`)}`, { size: 10.5, gap: 3 });
    w.y -= 4;
  }

  // Results
  w.heading(t("tools.agent.r.checks"));
  for (const area of AREAS) {
    w.text(t(`tools.agent.area.${area}`).toUpperCase(), { size: 8.5, bold: true, color: MUTED, gap: 2 });
    for (const c of scan.checks.filter((x) => x.area === area)) {
      w.need(30);
      const mk = MARK[c.status];
      w.page.drawCircle({ x: M + 6, y: w.y - 6, size: 6, color: mk.color });
      w.page.drawText(mk.label, { x: M + 6 - bold.widthOfTextAtSize(mk.label, 6.5) / 2, y: w.y - 8.3, size: 6.5, font: bold, color: rgb(1, 1, 1) });
      w.text(t(`tools.agent.check.${c.id}.name`), { size: 10.5, bold: true, color: NAVY, indent: 18, gap: 0 });
      w.text(checkText(c, t), { size: 9.5, indent: 18, gap: 6 });
    }
    w.y -= 4;
  }

  // AI agents, one line each
  w.heading(t("tools.agent.r.agents"));
  for (const a of scan.agents) {
    w.need(16);
    const robots = t(`tools.agent.robots.${a.robots}`);
    const live = a.live ? t(`tools.agent.live.${a.live}`, { status: a.liveStatus ?? "" }) : t("tools.agent.live.none");
    const color = a.robots === "blocked" || a.live === "blocked" || a.live === "challenge" ? RED : a.robots === "partial" ? ORANGE : INK;
    w.text(`${a.token} (${a.company}) - ${robots} · ${live}${a.rule ? ` · ${t("tools.agent.r.rule", { line: a.rule.line, text: a.rule.text })}` : ""}`, { size: 9, color, gap: 1 });
  }
  w.y -= 6;

  if (opts.kit && scan.score >= 100) {
    // 100/100: nothing to fix; what AI agents look for is in place.
    w.heading(t("tools.agent.done.title"));
    w.text(t("tools.agent.done.body"), { size: 10.5, gap: 8 });
    for (const f of ["robots.txt", "llms.txt", "schema.html"] as const) {
      w.need(30);
      w.text(`${f === "schema.html" ? t("tools.agent.kit.file.schema.html") : f} · ${t("tools.agent.done.inPlace")}`, { size: 10.5, bold: true, color: NAVY, gap: 1 });
      w.text(t(`tools.agent.done.${f}`), { size: 9.5, gap: 6 });
    }
    const training = fixGuide(scan).find((f) => f.check === "training");
    if (training) w.text(`${t("tools.agent.done.optional")}: ${training.steps.map((st) => t(st.key, friendlyVars(st.vars, t))).join(" ")}`, { size: 9.5, gap: 6 });
    w.text(t("tools.agent.done.keep"), { size: 9.5, color: MUTED, gap: 8 });
  } else if (opts.kit) {
    const fixes = fixGuide(scan);
    const platform = t(`tools.agent.platform.${guidePlatform(scan.platform)}`);
    w.heading(t("tools.agent.kit.title"));
    w.text(fixes.length ? t("tools.agent.kit.body", { platform }) : t("tools.agent.kit.none"), { size: 10.5, gap: 8 });
    fixes.forEach((f, i) => {
      w.need(50);
      w.text(`${t("tools.agent.kit.step", { n: i + 1 })} · ${t(`tools.agent.check.${f.check}.name`)}`, { size: 12, bold: true, color: BLUE, gap: 2 });
      w.text(t(`tools.agent.plain.${f.check}`), { size: 9.5, color: MUTED, indent: 10, gap: 4 });
      for (const st of f.steps) w.text(`- ${t(st.key, friendlyVars(st.vars, t))}`, { size: 10, indent: 10, gap: 2 });
      if (f.file) w.text(`> ${t("tools.agent.pdf.attached", { file: t(`tools.agent.kit.file.${f.file}`) })}`, { size: 9.5, bold: true, color: ORANGE, indent: 10, gap: 8 });
      else w.y -= 6;
    });

    w.heading(t("tools.agent.kit.files"));
    w.text(t("tools.agent.pdf.filesIntro"), { size: 10.5, gap: 8 });
    for (const f of KIT_FILES) {
      w.text(t(`tools.agent.kit.file.${f}`), { size: 10.5, bold: true, color: NAVY, gap: 1 });
      w.text(t(`tools.agent.kit.file.${f}.body`), { size: 9.5, gap: 6 });
    }
  }

  // Help: book, email or text us
  helpBox(doc, w, font, bold, row, t);

  return Buffer.from(await doc.save());
}
