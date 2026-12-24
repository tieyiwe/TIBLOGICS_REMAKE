import { redirect } from "next/navigation";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import { can } from "@/lib/admin/permissions";
import { PageHeader } from "@/components/admin/ui";
import { AnalyticsTabs } from "../tabs";
import VisitorsClient from "./VisitorsClient";

// Analytics > Live: who is on the site now, what they visit and click, and
// the last 24 hours, in the same frame as the other analytics sections.

export const dynamic = "force-dynamic";
export const metadata = { title: "Live visitors" };

export default async function VisitorsPage() {
  const session = await requireAdminPage();
  if (!can(session.user, "analytics")) redirect("/admin_pro/no-access");
  return (
    <div className="space-y-5">
      <PageHeader title="Live visitors" subtitle="Who is on the site right now, what they visit and click, and the last 24 hours." />
      <AnalyticsTabs active="/admin_pro/analytics/visitors" viewer={session.user} />
      <VisitorsClient />
    </div>
  );
}
