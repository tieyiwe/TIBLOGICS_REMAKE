import { mailTransport, MAIL_FROM } from "@/lib/resend";
import { format, type Locale } from "@/lib/i18n/config";
import { dictionary } from "@/lib/i18n/messages";

// AI Answer Tracker emails, in the buyer's language. Customer-typed values are escaped.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function tr(locale: Locale) {
  const dict = dictionary(locale);
  const en = dictionary("en");
  return (key: string, vars?: Record<string, string | number>) => format(dict[key] ?? en[key] ?? key, vars);
}

export async function sendAnswersReadyEmail(o: { email: string; business: string; link: string; locale: Locale }) {
  const t = tr(o.locale);
  const p = (s: string) => `<p style="font-size:14px;color:#3A4A5C;line-height:1.7;margin:0 0 12px;">${s}</p>`;
  const html = `
  <div style="background:#F4F7FB;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e6ebf1;">
      <div style="background:linear-gradient(135deg,#0D1B2A,#1B3A6B);padding:26px 32px;">
        <div style="font-size:19px;font-weight:800;color:#fff;letter-spacing:.04em;">TIB<span style="color:#F47C20;">LOGICS</span> · ${esc(t("tools.answers.name"))}</div>
      </div>
      <div style="padding:32px;">
        <h1 style="font-size:21px;color:#0D1B2A;margin:0 0 14px;">${esc(t("tools.answers.email.title"))}</h1>
        ${p(esc(t("tools.answers.email.body", { business: o.business })))}
        <div style="margin:22px 0;"><a href="${esc(o.link)}" style="display:inline-block;background:#F47C20;color:#fff;font-weight:700;font-size:15px;text-decoration:none;padding:13px 28px;border-radius:10px;">${esc(t("tools.answers.email.button"))}</a></div>
        ${p(esc(t("tools.answers.email.help")))}
      </div>
      <div style="background:#F4F7FB;padding:18px 32px;text-align:center;color:#7A8FA6;font-size:12px;line-height:1.6;">
        ${esc(t("tools.answers.email.private"))}
      </div>
    </div>
  </div>`;
  await mailTransport().sendMail({
    from: MAIL_FROM,
    to: o.email,
    subject: t("tools.answers.email.subject", { business: o.business }),
    html,
  });
}
