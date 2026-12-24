import { jsonObject } from "@/lib/http/body";
import { clientIp } from "@/lib/client-ip";
import { NextRequest, NextResponse } from "next/server";
import { getT } from "@/lib/i18n/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { isValidEmail, checkRateLimit } from "@/lib/require-admin";

// Saves / updates a shopper's cart keyed by email so we can send an
// abandonment reminder later. Called when a shopper opts in from the drawer.
export async function POST(req: NextRequest) {
  const t = await getT();
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`shop-cart:${ip}`, 20, 60_000))) {
    return NextResponse.json({ error: t("pages.api.tooMany") }, { status: 429 });
  }

  try {
    const { email, items } = await jsonObject(req);
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: t("pages.api.invalidEmail") }, { status: 400 });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: t("pages.api.shop.cartEmpty") }, { status: 400 });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    // At most a few saves per address an hour, so a stranger's address cannot be flooded.
    if (!(await checkRateLimit(`shop-cart-email:${cleanEmail}`, 5, 3_600_000))) {
      return NextResponse.json({ error: t("pages.api.tooMany") }, { status: 429 });
    }
    // Only ids and quantities come from the browser: names, images and prices
    // are read from the published catalogue, so the reminder email can only
    // ever show real products at their real price.
    const wanted = new Map<string, number>();
    for (const it of items.slice(0, 50) as Array<Record<string, unknown>>) {
      const id = typeof it?.id === "string" ? it.id.slice(0, 64) : "";
      if (id) wanted.set(id, Math.max(1, Math.min(99, Math.floor(Number(it.quantity) || 1))));
    }
    const products = wanted.size
      ? await prisma.product.findMany({ where: { id: { in: [...wanted.keys()] }, published: true }, select: { id: true, slug: true, name: true, price: true, images: true, currency: true } })
      : [];
    if (!products.length) return NextResponse.json({ error: t("pages.api.shop.cartEmpty") }, { status: 400 });
    const cleanItems = products.map((p) => ({ id: p.id, slug: p.slug, name: p.name.slice(0, 200), price: p.price, image: p.images[0] ?? null, quantity: wanted.get(p.id) ?? 1 }));
    const serverSubtotal = cleanItems.reduce((n, it) => n + it.price * it.quantity, 0);
    const cartCurrency = products[0].currency || "USD";

    await prisma.abandonedCart.upsert({
      where: { email: cleanEmail },
      update: {
        items: cleanItems as unknown as Prisma.InputJsonValue,
        subtotal: serverSubtotal,
        currency: cartCurrency,
        recoveredAt: null, // re-opened cart is no longer "recovered"
        // The reminder count is kept: at most two reminders per address, however often it is saved.
      },
      create: {
        email: cleanEmail,
        items: cleanItems as unknown as Prisma.InputJsonValue,
        subtotal: serverSubtotal,
        currency: cartCurrency,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/shop/cart]", err);
    return NextResponse.json({ error: t("pages.api.shop.saveFailed") }, { status: 500 });
  }
}
