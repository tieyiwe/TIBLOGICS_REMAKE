import { requireAdminPage } from "../_lib/admin-page-auth";
import AlertsClient from "./AlertsClient";

// Alerts & app: install the admin as an app, turn on push alerts for this
// device, and choose which alerts it gets (components/admin/app, lib/admin/push).
export const dynamic = "force-dynamic";
export const metadata = { title: "Alerts & app" };

export default async function AlertsPage() {
  await requireAdminPage();
  return <AlertsClient />;
}
