import { refusedWrite } from "@/lib/http/db-error";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { sendCampaign } from "@/lib/newsletter/send";
import { readBody } from "@/lib/http/body";
import { requireAdmin } from "@/lib/require-admin";

export async function GET() {
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  try {
    const [campaigns, subscriberCount] = await Promise.all([
      prisma.newsletterCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.newsletterSubscriber.count({ where: { active: true } }),
    ]);
    return NextResponse.json({ campaigns, subscriberCount });
  } catch {
    return NextResponse.json({ campaigns: [], subscriberCount: 0 });
  }
}

export async function POST(req: NextRequest) {
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  try {
    const body = await readBody<Record<string, unknown>>(req);

    if (!body.title || typeof body.title !== "string" || body.title.length > 300) {
      return NextResponse.json({ error: "Invalid title" }, { status: 400 });
    }
    if (!body.subject || typeof body.subject !== "string" || body.subject.length > 300) {
      return NextResponse.json({ error: "Invalid subject" }, { status: 400 });
    }
    if (!body.contentHtml || typeof body.contentHtml !== "string") {
      return NextResponse.json({ error: "contentHtml required" }, { status: 400 });
    }

    const campaign = await prisma.newsletterCampaign.create({
      data: {
        title: body.title,
        subject: body.subject,
        previewText: typeof body.previewText === "string" ? body.previewText.slice(0, 200) : null,
        contentHtml: body.contentHtml,
        category: typeof body.category === "string" ? body.category.slice(0, 50) : "general",
        status: "DRAFT",
        sentBy: typeof body.sentBy === "string" ? body.sentBy.slice(0, 100) : "Admin",
      },
    });

    if (body.send === true) {
      return sendCampaign(campaign.id);
    }

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    console.error("Campaign create error:", err);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}
