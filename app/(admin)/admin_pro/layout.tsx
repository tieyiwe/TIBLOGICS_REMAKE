import type { Metadata, Viewport } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import AdminShell from "./AdminShell";
import "../admin.css";

// The installable admin app (app/admin-app.webmanifest, public/admin-sw.js):
// the manifest is linked only here, so installing from an admin page installs
// the console. iOS reads appleWebApp instead of the manifest.
export const metadata: Metadata = {
  title: { default: "TIBLOGICS Admin", template: "%s · TIBLOGICS Admin" },
  robots: { index: false, follow: false },
  manifest: "/admin-app.webmanifest",
  appleWebApp: { capable: true, title: "TIB Admin", statusBarStyle: "default" },
  // Its own favicon: the mark on deep ink (public/admin-icon.svg), unlike the
  // public site's white one, so admin tabs are told apart at a glance.
  icons: {
    icon: [
      { url: "/admin-icon.svg", type: "image/svg+xml" },
      { url: "/pwa/admin-96.png", type: "image/png", sizes: "96x96" },
    ],
    shortcut: "/pwa/admin-96.png",
    apple: "/pwa/admin-apple-touch.png",
  },
};
export const viewport: Viewport = { themeColor: "#0B1726", viewportFit: "cover" };

// Reads the session on the server (a JWT decode, no database) and hands it to
// the client shell, which used to show "Loading admin" until the browser had
// fetched it. Access control is unchanged: proxy.ts and each page's
// requireAdminPage() still decide who gets in.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions).catch(() => null);
  return <AdminShell session={session}>{children}</AdminShell>;
}
