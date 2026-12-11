import { redirect } from "next/navigation";
import { requireAdminPage } from "../_lib/admin-page-auth";
import { PageHeader } from "@/components/admin/ui";
import { parseFilters } from "@/lib/analytics/filters";
import { dashboardData, getLayout, permitted } from "@/lib/analytics/dashboard";
import { AnalyticsTabs } from "./tabs";
import DashboardClient from "./DashboardClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics dashboard" };

// Analytics > Dashboard, the first analytics page: the widgets each viewer
// chose and arranged (lib/analytics/dashboard.ts), most important first by
// default. Each widget opens its detailed page.

export default async function AnalyticsDashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage();
  const viewer = session.user;
  const catalog = permitted(viewer);
  if (!catalog.length) redirect("/admin_pro/no-access");
  const f = parseFilters(await searchParams, { range: 30 });
  const { layout, custom } = await getLayout(viewer.email ?? "", viewer);
  const data = await dashboardData(f, layout.items.map((i) => i.id), viewer);
  return (
    <div className="space-y-5">
      <PageHeader title="Analytics" subtitle="Your key numbers first. Click any widget for its details; customize to add, move, resize or hide widgets." className="mb-0" />
      <AnalyticsTabs active="/admin_pro/analytics" viewer={viewer} />
      <DashboardClient
        catalog={catalog.map(({ id, title, hint, size, href }) => ({ id, title, hint, size, href }))}
        initialLayout={layout}
        custom={custom}
        initialData={data}
        range={{ key: String(f.range), from: f.from.toISOString().slice(0, 10), to: new Date(f.to.getTime() - 86_400_000).toISOString().slice(0, 10), days: f.days }}
      />
    </div>
  );
}
