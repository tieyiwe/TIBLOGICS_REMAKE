import prisma from "@/lib/prisma";
import { sendOrderConfirmationEmail } from "@/lib/resend";
import { grantDownloadsForOrder } from "./delivery";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXTAUTH_URL ?? "https://tiblogics.com").replace(/\/$/, "");

/**
 * The buyer's confirmation, with the download links (the only place they are
 * given). Written from the order itself, so a later try sends the same links;
 * an order refunded or cancelled meanwhile gets nothing.
 */
export async function sendOrderEmail(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order?.email || !["paid", "fulfilled"].includes(order.status)) return;
  // Existing links are returned as they are; missing ones are made. If they
  // cannot be, the receipt still goes out (sales is told by the webhook).
  const grants = await grantDownloadsForOrder(order.id, order.email).catch((err) => {
    console.error("[shop/order-email] links", order.orderNumber, err instanceof Error ? err.message : err);
    return [];
  });
  await sendOrderConfirmationEmail({
    email: order.email,
    customerName: order.customerName,
    orderNumber: order.orderNumber,
    items: (Array.isArray(order.items) ? order.items : []) as unknown as Parameters<typeof sendOrderConfirmationEmail>[0]["items"],
    total: order.total,
    currency: order.currency,
    downloads: grants.map((g) => ({ name: g.productName, url: `${SITE_URL}/api/shop/download/${g.token}`, format: g.fileFormat, expiresAt: g.expiresAt })),
  });
}
