import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { AgentReadyScan } from "@prisma/client";
import type { Locale } from "@/lib/i18n/config";
import { translatorFor } from "@/lib/i18n/server";
import { BLUE, GREEN, H, INK, M, MUTED, NAVY, ORANGE, RED, W, Writer, safe, scoreColor } from "@/lib/scanner/pdf";
import type { AgentScan, Area, Status } from "./scan";
import { fixGuide, guidePlatform, KIT_FILES } from "./kit";
import { checkText, friendlyVars } from "./text";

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

export function agentPdfName(row: Pick<AgentReadyScan, "host">, kit: boolean): string {
  return `TIBLOGICS-AI-agent-${kit ? "fix-guide" : "report"}-${row.host.replace(/[^a-z0-9.-]/gi, "-")}.pdf`;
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

  if (opts.kit) {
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
    for (const f of KIT_FILES) {
      w.text(t(`tools.agent.kit.file.${f}`), { size: 10.5, bold: true, color: NAVY, gap: 1 });
      w.text(t(`tools.agent.kit.file.${f}.body`), { size: 9.5, gap: 6 });
    }
  }

  // Help
  w.heading(t("tools.agent.help.title"));
  w.text(t("tools.agent.help.body"), { size: 10.5, gap: 4 });
  w.text("tiblogics.com/book  ·  tiblogics.com/contact", { size: 10.5, bold: true, color: ORANGE });

  return Buffer.from(await doc.save());
}
