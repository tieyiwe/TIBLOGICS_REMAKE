import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyNewsletterToken } from "@/lib/newsletter/unsubscribe";

// The signed "subscribe me again" link (lib/newsletter/reconfirm.ts): the
// address's owner switches the newsletter back on, then lands on /unsubscribe.
export async function GET(req: NextRequest) {
  const back = new URL("/unsubscribe", req.url);
  const email = verifyNewsletterToken(req.nextUrl.searchParams.get("t"), "newsletter-resub");
  if (!email) {
    back.searchParams.set("result", "error");
    return NextResponse.redirect(back, 303);
  }
  await prisma.newsletterSubscriber.updateMany({ where: { email }, data: { active: true, unsubscribedAt: null } }).catch(() => null);
  back.searchParams.set("result", "resubscribed");
  return NextResponse.redirect(back, 303);
}
