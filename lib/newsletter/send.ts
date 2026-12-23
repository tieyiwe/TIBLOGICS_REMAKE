import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import resend from "@/lib/resend";
import { escapeHtml } from "@/lib/require-admin";
import { ensureNewsletterSendTable } from "./db";
import { unsubscribeUrl } from "./unsubscribe";

/** A send with no progress for this long was cut off (a restart) and can be resumed. */
const STALLED_MS = 10 * 60_000;

/**
 * Emails a campaign to every active subscriber, each address once. Every
 * address is recorded before its email goes out, so a second Send, or
 * resuming a send that a restart cut off, only writes to those left.
 */
export async function sendCampaign(campaignId: string): Promise<NextResponse> {
  await ensureNewsletterSendTable();
  const claimed = await prisma.newsletterCampaign.updateMany({
    where: { id: campaignId, OR: [{ status: "DRAFT" }, { status: "SENDING", updatedAt: { lt: new Date(Date.now() - STALLED_MS) } }] },
    data: { status: "SENDING" },
  });
  if (claimed.count === 0) {
    const exists = await prisma.newsletterCampaign.findUnique({ where: { id: campaignId }, select: { status: true } });
    return exists
      ? NextResponse.json({ error: `This campaign is already ${exists.status.toLowerCase()}.` }, { status: 409 })
      : NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const campaign = await prisma.newsletterCampaign.findUniqueOrThrow({ where: { id: campaignId } });
  const subscribers = await prisma.newsletterSubscriber.findMany({ where: { active: true }, select: { email: true, firstName: true } });

  let failed = 0;
  const BATCH = 10;
  for (let i = 0; i < subscribers.length; i += BATCH) {
    const results = await Promise.allSettled(
      subscribers.slice(i, i + BATCH).map(async (sub) => {
        const mine = await prisma.$executeRaw`
          INSERT INTO "NewsletterSend" ("campaignId", "email") VALUES (${campaignId}, ${sub.email}) ON CONFLICT DO NOTHING`;
        if (!mine) return; // already sent
        try {
          await resend.emails.send({
            from: process.env.FROM_EMAIL ?? "newsletter@tiblogics.com",
            to: sub.email,
            subject: campaign.subject,
            html: campaignHtml(campaign.contentHtml, sub.firstName, sub.email),
          });
        } catch (err) {
          await prisma.$executeRaw`DELETE FROM "NewsletterSend" WHERE "campaignId" = ${campaignId} AND "email" = ${sub.email}`;
          throw err;
        }
      }),
    );
    failed += results.filter((r) => r.status === "rejected").length;
    // A sign of life, so a slow send is not taken for a stalled one.
    await prisma.newsletterCampaign.update({ where: { id: campaignId }, data: { status: "SENDING" } });
    // The mail server is down, not one address: stop, keep what was sent.
    if (failed >= 20 && failed > (i + BATCH) / 2) break;
  }

  const [{ n: sent }] = await prisma.$queryRaw<Array<{ n: number }>>`SELECT count(*)::int AS n FROM "NewsletterSend" WHERE "campaignId" = ${campaignId}`;
  if (subscribers.length && (sent === 0 || failed >= 20 && sent < subscribers.length / 2)) {
    await prisma.newsletterCampaign.update({ where: { id: campaignId }, data: { status: "DRAFT", recipientCount: sent } });
    return NextResponse.json(
      { error: `The mail server refused the emails (${sent} of ${subscribers.length} sent). The campaign is still a draft: send it again to reach the others.`, sent },
      { status: 502 },
    );
  }
  await prisma.newsletterCampaign.update({ where: { id: campaignId }, data: { status: "SENT", sentAt: new Date(), recipientCount: sent } });
  return NextResponse.json({ message: `Sent to ${sent} subscribers`, sent, failed });
}

/**
 * A campaign's email for one subscriber. A draft saved from Compose is already
 * a whole email (with a {{email}} placeholder): it is sent as is, not wrapped
 * in a second one.
 */
function campaignHtml(content: string, firstName: string | null, email: string): string {
  if (/^\s*<!DOCTYPE/i.test(content)) {
    const named = firstName ? content.replace(">Hi there,<", () => `>Hi ${escapeHtml(firstName)},<`) : content;
    return named.replaceAll("{{unsubscribe}}", unsubscribeUrl(email));
  }
  return buildEmailHtml(content, firstName, email);
}

function buildEmailHtml(content: string, firstName: string | null, email: string): string {
  const greeting = firstName ? `Hi ${escapeHtml(firstName)},` : "Hi there,";
  const unsubUrl = unsubscribeUrl(email);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F4F7FB;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:24px auto;background:white;border-radius:16px;overflow:hidden;">
    <div style="background:linear-gradient(135deg,#1B3A6B,#2251A3);padding:28px 32px;text-align:center;">
      <h1 style="color:white;margin:0;font-size:22px;">TIB<span style="color:#F47C20;">LOGICS</span></h1>
    </div>
    <div style="padding:32px;">
      <p style="color:#3A4A5C;font-size:15px;margin-bottom:24px;">${greeting}</p>
      <div style="color:#0D1B2A;font-size:15px;line-height:1.7;">${content}</div>
      <div style="margin-top:40px;padding-top:24px;border-top:1px solid #E8EFF8;text-align:center;">
        <p style="color:#7A8FA6;font-size:12px;">You're receiving this because you subscribed to TIBLOGICS AI Insights.<br>
          <a href="${unsubUrl}" style="color:#7A8FA6;">Unsubscribe</a>
        </p>
      </div>
    </div>
  </div>
</body></html>`;
}
