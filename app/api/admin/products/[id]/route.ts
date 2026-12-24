import { refusedWrite } from "@/lib/http/db-error";
import { jsonObject } from "@/lib/http/body";
import { NextRequest, NextResponse } from "next/server";
import { cleanCopy, cleanLine } from "@/lib/text/clean-copy";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requirePermission } from "@/lib/require-admin";
import { revalidateShop } from "@/lib/shop/revalidate";
import { parseDeliveryFields } from "@/lib/shop/delivery-fields";
import { auditFromRequest } from "@/lib/admin/audit";
import { INDEXNOW_SECTIONS, indexNowSoon } from "@/lib/seo/indexnow";

// PATCH — update a product
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  const { id } = await params;

  try {
    const body = await jsonObject(req);
    const data: Record<string, unknown> = {};

    // Saved clean: no markdown or stray characters from pasted copy.
    if (body.name != null) data.name = cleanLine(String(body.name));
    if (body.tagline !== undefined) data.tagline = body.tagline ? cleanLine(String(body.tagline)).slice(0, 160) || null : null;
    if (body.description != null) data.description = cleanCopy(String(body.description));
    if (body.price != null) data.price = Math.max(0, Math.round(Number(body.price) || 0));
    if (body.compareAtPrice !== undefined)
      data.compareAtPrice = body.compareAtPrice ? Math.max(0, Math.round(Number(body.compareAtPrice))) : null;
    if (body.currency != null) data.currency = String(body.currency);
    if (body.images != null) data.images = Array.isArray(body.images) ? body.images.filter(Boolean).slice(0, 8) : [];
    if (body.category != null) data.category = String(body.category);
    if (body.collections != null) data.collections = Array.isArray(body.collections) ? body.collections.filter(Boolean).slice(0, 20) : [];
    if (body.tags != null) data.tags = Array.isArray(body.tags) ? body.tags.filter(Boolean).slice(0, 12) : [];
    if (body.stock !== undefined)
      data.stock = body.stock === "" || body.stock == null ? null : Math.max(0, Math.round(Number(body.stock)));
    if (body.digital != null) data.digital = !!body.digital;
    if (body.featured != null) data.featured = !!body.featured;
    if (body.published != null) {
      // Team & Roles: publishing or unpublishing needs "store.publish".
      const cur = await prisma.product.findUnique({ where: { id }, select: { published: true } });
      if (cur && cur.published !== !!body.published) {
        const denied = await requirePermission("store.publish");
        if (denied) return denied;
      }
      data.published = !!body.published;
    }
    if (body.onSale != null) data.onSale = !!body.onSale;
    if (body.sku !== undefined) data.sku = body.sku ? String(body.sku).slice(0, 60) : null;

    const current = await prisma.product.findUnique({
      where: { id },
      select: {
        deliveryType: true, fileKey: true, externalUrl: true, published: true, digital: true,
        price: true, currency: true, downloadDays: true, maxDownloads: true,
      },
    });
    if (!current) return NextResponse.json({ error: "Product not found" }, { status: 404 });
    const delivery = parseDeliveryFields(body, current);
    if (!delivery.ok) return NextResponse.json({ error: delivery.error }, { status: 400 });
    Object.assign(data, delivery.data);

    // A product on sale, or one people already bought: what buyers pay and
    // what they receive (the file or link, which past buyers' download links
    // follow too) is part of what was published, so changing it needs
    // "store.publish" like publishing does. Name, description, images and
    // the rest stay open to Store managers.
    const live = ["price", "currency", "deliveryType", "fileKey", "externalUrl", "downloadDays", "maxDownloads"];
    if (live.some((k) => data[k] !== undefined && data[k] !== (current as Record<string, unknown>)[k])) {
      if (current.published || (await prisma.downloadGrant.count({ where: { productId: id } }))) {
        const denied = await requirePermission("store.publish");
        if (denied) return denied;
      }
    }

    const product = await prisma.product.update({ where: { id }, data });
    revalidateShop(product.slug);
    // Published, unpublished or edited: the URL changed either way.
    if (product.published || current.published) indexNowSoon(INDEXNOW_SECTIONS.product(product.slug));
    if (current.published !== product.published) await auditFromRequest(product.published ? "product.publish" : "product.unpublish", { type: "product", id: product.id, label: product.name }, null);
    return NextResponse.json({ product });
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    console.error("[admin/products PATCH]", err);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

// DELETE — remove a product
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authErr = await requireAdmin();
  if (authErr) return authErr;

  const { id } = await params;
  // Deleting a product on sale takes it off the store: "store.publish".
  if ((await prisma.product.findUnique({ where: { id }, select: { published: true } }))?.published) {
    const denied = await requirePermission("store.publish");
    if (denied) return denied;
  }
  try {
    // Buyers' download rights go with the row, so a product somebody paid for
    // is taken off sale, not deleted.
    const buyers = await prisma.downloadGrant.count({ where: { productId: id } });
    if (buyers) {
      return NextResponse.json({ error: `${buyers} buyer${buyers === 1 ? "" : "s"} can still download this product. Unpublish it instead.` }, { status: 409 });
    }
    const gone = await prisma.product.deleteMany({ where: { id } });
    if (!gone.count) return NextResponse.json({ error: "Not found" }, { status: 404 });
    revalidateShop();
    return NextResponse.json({ ok: true });
  } catch (err) {
    const refused = refusedWrite(err);
    if (refused) return refused;
    console.error("[admin/products DELETE]", err);
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}
