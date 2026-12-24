/* TIBLOGICS Admin service worker.
 *
 * Registered by components/admin/app/AdminApp.tsx on /admin_pro pages, scope
 * "/admin_pro" (no trailing slash, so the dashboard itself is covered: it is
 * the app's start page). It exists for two things only:
 *   - push alerts (lib/admin/push): show them, and open the right admin page
 *     on tap (focusing an open admin window when there is one);
 *   - being installable: a page served when the network is down, so the app
 *     opens to a clear message instead of a browser error.
 * It never caches admin pages, API answers or anything signed in: the only
 * stored file is the offline page itself.
 */
const VERSION = "admin-v1";
const OFFLINE_URL = "/admin-offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.add(new Request(OFFLINE_URL, { cache: "reload" }))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("admin-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Page loads only: when the network fails, the offline page. Nothing is cached.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "TIBLOGICS Admin", body: event.data ? event.data.text() : "" };
  }
  const url = typeof data.url === "string" && data.url.startsWith("/admin_pro") ? data.url : "/admin_pro";
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(data.title || "TIBLOGICS Admin", {
        body: data.body || "",
        icon: "/pwa/admin-192.png",
        badge: "/pwa/admin-badge-96.png",
        tag: data.tag || undefined,
        renotify: !!data.tag,
        timestamp: Date.now(),
        data: { url },
      });
      // The app icon shows how many alerts are waiting (where supported).
      if (self.navigator.setAppBadge) {
        const open = await self.registration.getNotifications();
        self.navigator.setAppBadge(open.length).catch(() => {});
      }
      // Open admin windows refresh their bell at once.
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of wins) w.postMessage({ type: "admin-alert", kind: data.kind || null });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/admin_pro", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const admin = wins.find((w) => new URL(w.url).pathname.startsWith("/admin_pro"));
      if (admin) {
        await admin.focus();
        await admin.navigate(url).catch(() => admin.postMessage({ type: "admin-open", url }));
      } else {
        await self.clients.openWindow(url);
      }
      if (self.navigator.setAppBadge) {
        const open = await self.registration.getNotifications();
        if (open.length) self.navigator.setAppBadge(open.length).catch(() => {});
        else if (self.navigator.clearAppBadge) self.navigator.clearAppBadge().catch(() => {});
      }
    })(),
  );
});

// The push service renewed this browser's address: tell the server.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const res = await fetch("/api/admin/push", { credentials: "include" });
      if (!res.ok) return;
      const { publicKey } = await res.json();
      const pad = "=".repeat((4 - (publicKey.length % 4)) % 4);
      const raw = atob((publicKey + pad).replace(/-/g, "+").replace(/_/g, "/"));
      const key = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      const sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const j = sub.toJSON();
      await fetch("/api/admin/push", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: j.endpoint, keys: j.keys, label: "Renewed" }),
      });
    })().catch(() => {}),
  );
});
