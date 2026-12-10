// Web app manifest for the TIBLOGICS admin app, linked ONLY from the admin
// pages (app/(admin)/admin_pro/layout.tsx), so installing from there installs
// the admin console, not the public site or ARFA. Public on purpose: browsers
// fetch manifests without cookies. It holds nothing private.

export const dynamic = "force-static";

export function GET() {
  const manifest = {
    id: "/admin_pro",
    name: "TIBLOGICS Admin",
    short_name: "TIB Admin",
    description: "Bookings, requests, payments and the team, with alerts the moment something comes in.",
    start_url: "/admin_pro?source=app",
    scope: "/admin_pro",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone"],
    orientation: "any",
    background_color: "#F7F5F1",
    theme_color: "#0B1726",
    categories: ["business", "productivity"],
    lang: "en",
    icons: [
      { src: "/pwa/admin-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/admin-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/admin-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today", url: "/admin_pro", icons: [{ src: "/pwa/admin-96.png", sizes: "96x96", type: "image/png" }] },
      { name: "Appointments", url: "/admin_pro/appointments", icons: [{ src: "/pwa/admin-96.png", sizes: "96x96", type: "image/png" }] },
      { name: "Support", url: "/admin_pro/communications/support", icons: [{ src: "/pwa/admin-96.png", sizes: "96x96", type: "image/png" }] },
    ],
    prefer_related_applications: false,
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" },
  });
}
