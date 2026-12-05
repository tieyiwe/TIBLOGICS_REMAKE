import type { AgentReadyScan } from "@prisma/client";
import { SITE_URL } from "@/lib/seo/site";
import { PAID_SUPPORT_EMAIL } from "@/lib/payments/support";
import { mailTransport, MAIL_FROM } from "@/lib/resend";
import { escapeHtml } from "@/lib/require-admin";
import type { Locale } from "@/lib/i18n/config";
import { translatorFor } from "@/lib/i18n/server";
import { AGENT_PATH, type Buy } from "./service";
import type { AgentScan } from "./scan";
import { fixGuide, kitFile, KIT_FILES } from "./kit";
import { agentPdf, agentPdfName } from "./pdf";
import { recordDelivery } from "@/lib/payments/delivery-copy";
import { helpEmail, helpPhone } from "./prices";

// The buyer's delivery email, sent once per payment (markPaid):
//   report  the results as a branded PDF, and the link to the live report
//   kit     the fix guide as a branded PDF, the files to upload, the first
//           fixes to do, and the link (with the re-scans)
// The link stays their access; the email is the copy they keep. The owner's
// sale email is the platform's own (lib/payments/sale-alert.ts).

const SITE = (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com").replace(/\/$/, "");

const COLOR = { ready: "#1E9E6A", partial: "#C77700", notReady: "#C62828" } as const;
const SAVE_AS: Record<string, string> = { "robots-no-training.txt": "robots-no-ai-training.txt", "schema.html": "structured-data.html" };

export async function sendAgentReceipt(row: AgentReadyScan, buy: Buy): Promise<void> {
  if (!row.email) return;
  const locale = (["en", "fr", "sw"].includes(row.locale) ? row.locale : "en") as Locale;
  const t = translatorFor(locale);
  const esc = escapeHtml;
  const kit = buy === "kit";
  const scan = row.result as unknown as AgentScan;
  const link = `${SITE}${AGENT_PATH}/r/${row.token}`;
  const title = t(kit ? "tools.agent.email.kitTitle" : "tools.agent.email.reportTitle", { host: row.host });
  const body = t(kit ? "tools.agent.email.kitBody" : "tools.agent.email.reportBody", { host: row.host });
  const verdictColor = COLOR[scan.verdict] ?? "#0D1B2A";
  const fixes = kit ? fixGuide(scan).filter((f) => f.check !== "training").slice(0, 3) : [];

  // Attachments: the PDF always; the kit's files too.
  const attachments: Array<{ filename: string; content: Buffer | string; contentType: string }> = [];
  try {
    attachments.push({ filename: agentPdfName(row, kit), content: await agentPdf(row, { kit, locale }), contentType: "application/pdf" });
  } catch (err) {
    console.error("[agent-ready] pdf", err instanceof Error ? err.message : err);
  }
  if (kit) {
    for (const f of KIT_FILES) {
      const file = kitFile(scan, f);
      attachments.push({ filename: SAVE_AS[f] ?? f, content: file.body, contentType: "text/plain; charset=utf-8" });
    }
  }

  const helpTo = helpEmail();
  const phone = helpPhone();
  const digits = phone.replace(/[^0-9+]/g, "");
  const helpMsg = t("tools.agent.pdf.helpMessage", { host: row.host });
  const contactLinks = [
    `<a href="${esc(`${SITE_URL}/book?topic=ai-agent-readiness`)}" style="display:inline-block;margin:12px 16px 0 0;color:#F9A96B;font-weight:700;font-size:14px;text-decoration:none;">${esc(t("tools.agent.email.book"))} &rarr;</a>`,
    `<a href="${esc(`mailto:${helpTo}?subject=${encodeURIComponent(helpMsg)}&body=${encodeURIComponent(`${helpMsg}\n${link}\n\n`)}`)}" style="display:inline-block;margin:12px 16px 0 0;color:#F9A96B;font-weight:700;font-size:14px;text-decoration:none;">${esc(t("tools.agent.pdf.helpEmail"))} &rarr;</a>`,
    ...(digits ? [`<a href="${esc(`sms:${digits}?&body=${encodeURIComponent(helpMsg)}`)}" style="display:inline-block;margin:12px 16px 0 0;color:#F9A96B;font-weight:700;font-size:14px;text-decoration:none;">${esc(t("tools.agent.pdf.helpText"))} &rarr;</a>`] : []),
  ].join("");
  const li = (s: string) => `<li style="margin:0 0 8px;">${s}</li>`;
  const inside = (kit ? [1, 2, 3, 4] : [1, 2, 3]).map((n) => li(esc(t(`tools.agent.email.${kit ? "kitInside" : "reportInside"}${n}`)))).join("");
  const html = `
  <div style="background:#F4F7FB;padding:32px 12px;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #E3E9F2;">
      <div style="background:#0D1B2A;background-image:linear-gradient(135deg,#0D1B2A,#1B3A6B);padding:26px 32px;">
        <div style="font-size:20px;font-weight:800;color:#ffffff;letter-spacing:.2px;">TIB<span style="color:#F47C20;">LOGICS</span></div>
        <div style="margin-top:6px;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#F9A96B;">${esc(t("tools.agent.name"))}</div>
      </div>
      <div style="padding:30px 32px 8px;">
        <h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#0D1B2A;">${esc(title)}</h1>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#3A4A5C;">${esc(body)}</p>
        <table role="presentation" width="100%" style="border-collapse:collapse;background:#F6F8FB;border-radius:14px;">
          <tr>
            <td style="padding:18px 20px;width:90px;">
              <div style="width:72px;height:72px;border-radius:50%;background:#ffffff;border:4px solid ${verdictColor};text-align:center;line-height:72px;font-size:26px;font-weight:800;color:${verdictColor};">${scan.score}</div>
            </td>
            <td style="padding:18px 20px 18px 0;">
              <div style="font-size:16px;font-weight:700;color:${verdictColor};">${esc(t(`tools.agent.verdict.${scan.verdict}`))}</div>
              <div style="margin-top:4px;font-size:13px;color:#5A6E84;">${esc(scan.url)}</div>
            </td>
          </tr>
        </table>
        <h2 style="margin:26px 0 10px;font-size:16px;color:#0D1B2A;">${esc(t("tools.agent.email.insideTitle"))}</h2>
        <ul style="margin:0;padding-left:20px;font-size:14px;line-height:1.5;color:#3A4A5C;">${inside}</ul>
        ${
          fixes.length
            ? `<h2 style="margin:26px 0 10px;font-size:16px;color:#0D1B2A;">${esc(t("tools.agent.email.startHere"))}</h2>
        <ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.5;color:#3A4A5C;">${fixes.map((f) => li(`<strong style="color:#0D1B2A;">${esc(t(`tools.agent.check.${f.check}.name`))}</strong><br><span style="font-size:13px;color:#5A6E84;">${esc(t(`tools.agent.plain.${f.check}`))}</span>`)).join("")}</ol>`
            : ""
        }
        <div style="margin:28px 0 8px;text-align:center;">
          <a href="${esc(link)}" style="display:inline-block;background:#F47C20;color:#ffffff;font-weight:700;font-size:15px;text-decoration:none;padding:14px 28px;border-radius:12px;">${esc(t(kit ? "tools.agent.email.kitButton" : "tools.agent.email.button"))}</a>
        </div>
        <p style="margin:12px 0 0;text-align:center;font-size:12px;color:#7A8FA6;">${esc(t(kit ? "tools.agent.email.attachedKit" : "tools.agent.email.attachedReport"))}</p>
      </div>
      <div style="margin:26px 32px 0;padding:20px;border-radius:14px;background:#0D1B2A;color:#ffffff;">
        <div style="font-size:15px;font-weight:700;">${esc(t("tools.agent.help.title"))}</div>
        <div style="margin-top:6px;font-size:13px;line-height:1.55;color:rgba(255,255,255,.75);">${esc(t("tools.agent.help.body"))}</div>
        <div>${contactLinks}</div>
        <div style="margin-top:8px;font-size:12px;color:rgba(255,255,255,.6);">${esc(t("tools.agent.pdf.helpOr", { email: helpTo }))}${digits ? ` &middot; ${esc(t("tools.agent.pdf.helpOrText", { phone }))}` : ""}</div>
      </div>
      <p style="margin:22px 32px 6px;font-size:13px;line-height:1.5;color:#3A4A5C;">${esc(t("tools.support.line", { email: PAID_SUPPORT_EMAIL }))}</p>
      <p style="margin:8px 32px 26px;font-size:12px;line-height:1.5;color:#7A8FA6;">${esc(t("tools.agent.email.keep"))}</p>
    </div>
  </div>`;
  const text = [title, "", body, "", `${scan.score}/100 · ${t(`tools.agent.verdict.${scan.verdict}`)}`, "", link, "", `${t("tools.agent.email.help")} ${SITE_URL}/book`, t("tools.support.line", { email: PAID_SUPPORT_EMAIL }), t("tools.agent.pdf.helpOr", { email: helpTo }), ...(digits ? [t("tools.agent.pdf.helpOrText", { phone })] : []), "", t("tools.agent.email.keep")].join("\n");
  // Admin keeps a copy (Tools > Paid deliveries), sent or not.
  const base = `/api/tools/agent-ready/${row.token}`;
  const copy = {
    product: "agent-ready" as const,
    kind: buy,
    refId: row.id,
    host: row.host,
    to: row.email,
    subject: title,
    html,
    text,
    locale,
    attachments: [
      { name: agentPdfName(row, kit), url: `${base}/pdf` },
      ...(kit ? KIT_FILES.map((f) => ({ name: SAVE_AS[f] ?? f, url: `${base}/file/${f}?download=1` })) : []),
    ],
  };
  try {
    await mailTransport().sendMail({
      from: MAIL_FROM,
      to: row.email,
      subject: title,
      html,
      text,
      attachments,
      replyTo: process.env.SCANNER_REPLY_TO || process.env.ADMIN_NOTIFY_EMAIL || undefined,
    });
  } catch (err) {
    await recordDelivery({ ...copy, status: "failed", error: err instanceof Error ? err.message : String(err) });
    throw err;
  }
  await recordDelivery({ ...copy, status: "sent" });
}
