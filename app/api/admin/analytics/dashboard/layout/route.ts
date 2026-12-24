import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requireAdmin } from "@/lib/require-admin";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { cleanLayout, defaultLayout, LayoutInput, saveLayout } from "@/lib/analytics/dashboard";

// The viewer's own dashboard layout (order, sizes, which widgets). PUT saves
// it, DELETE goes back to the default. Only widgets the viewer may see are kept.

export async function PUT(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const denied = await requireAdmin();
  if (denied) return denied;
  const user = (await getServerSession(authOptions))?.user;
  if (!user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = LayoutInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid layout" }, { status: 400 });
  const layout = cleanLayout(parsed.data, user);
  await saveLayout(user.email, layout);
  return NextResponse.json({ layout });
}

export async function DELETE(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const denied = await requireAdmin();
  if (denied) return denied;
  const user = (await getServerSession(authOptions))?.user;
  if (!user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await saveLayout(user.email, null);
  return NextResponse.json({ layout: defaultLayout(user) });
}
