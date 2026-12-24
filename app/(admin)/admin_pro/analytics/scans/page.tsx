import { redirect } from "next/navigation";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import { can } from "@/lib/admin/permissions";
import { PageHeader } from "@/components/admin/ui";
import { AnalyticsTabs } from "../tabs";
import ScanLogView from "../../scanner-leads/scan-log/ScanLogView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Scans" };

// Analytics > Scans: every URL scanned on any scanner, with totals, when,
// where from and on what device (the Scan log, in the analytics frame).
// Scanned sites and visitor locations: Scanner leads access.

export default async function AnalyticsScansPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage();
  if (!can(session.user, "scanner_leads")) redirect("/admin_pro/no-access");
  return (
    <ScanLogView
      sp={await searchParams}
      base="/admin_pro/analytics/scans"
      canExport={can(session.user, "data.export")}
      header={
        <div className="space-y-5">
          <PageHeader title="Scans" subtitle="Every URL scanned on any of the scanners: how many, which sites, when (your time zone), where from (approximate, from the visitor's IP) and on what device." />
          <AnalyticsTabs active="/admin_pro/analytics/scans" viewer={session.user} />
        </div>
      }
    />
  );
}
