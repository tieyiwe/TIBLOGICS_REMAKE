import { redirect } from "next/navigation";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import { can } from "@/lib/admin/permissions";
import { PageHeader } from "@/components/admin/ui";
import ScanLogView from "./ScanLogView";

export const dynamic = "force-dynamic";

// Scanner leads > Scan log (also Analytics > Scans). Same audience as Scanner leads.

const BASE = "/admin_pro/scanner-leads/scan-log";

export default async function ScanLogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireAdminPage();
  if (!can(session.user, "scanner_leads")) redirect("/admin_pro/no-access");
  return (
    <ScanLogView
      sp={await searchParams}
      base={BASE}
      canExport={can(session.user, "data.export")}
      header={
        <PageHeader
          title="Scan log"
          breadcrumb={[{ label: "Scanner leads", href: "/admin_pro/scanner-leads" }, { label: "Scan log" }]}
          subtitle="Every URL scanned on any scanner (website, competitor comparison, AI Agent Readiness, cyber, Readiness Monitor), including errors and limit hits: the site, the time (your time zone), the outcome, the visitor's approximate location from their IP, and their device. Addresses are stored anonymised."
          tabs={[{ label: "Leads", href: "/admin_pro/scanner-leads" }, { label: "Scan a website", href: "/admin_pro/scanner-leads/new" }, { label: "Cyber scan", href: "/admin_pro/scanner-leads/cyber" }, { label: "Scan log", href: BASE }]}
          activeTab={BASE}
        />
      }
    />
  );
}
