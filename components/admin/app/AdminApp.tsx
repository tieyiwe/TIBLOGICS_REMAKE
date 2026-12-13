"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

// The admin as an installed app: registers the admin service worker
// (public/admin-sw.js), offers installation (Chrome/Edge/Android prompt; Add
// to Home Screen steps on iPhone), and turns push alerts on or off for this
// device (lib/admin/push, /api/admin/push).

export interface TestResult { label: string; service: string; ok: boolean; status?: number; error?: string }
export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on" | "loading";
export interface AlertKindView { key: string; label: string; desc: string; on: boolean }

interface Ctx {
  installed: boolean;
  canInstall: boolean;
  platform: "ios" | "android" | "desktop";
  install: () => Promise<boolean>;
  push: PushState;
  kinds: AlertKindView[];
  muted: string[];
  devices: number;
  busy: boolean;
  error: string | null;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  setMuted: (next: string[]) => Promise<void>;
  sendTest: () => Promise<TestResult[] | null>;
  /** Shows a notification from this page, without the server or the push service. */
  localTest: () => Promise<string | null>;
  /** When this browser last received an alert from the server (this visit). */
  lastReceived: number | null;
  /** Bumped when an alert arrives while the admin is open (the bell refreshes). */
  alertTick: number;
}

const AppCtx = createContext<Ctx | null>(null);

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Computer";
  const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${os} · ${br}`;
}

async function json(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Something went wrong");
  return data;
}

export function AdminAppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [reg, setReg] = useState<ServiceWorkerRegistration | null>(null);
  const [bip, setBip] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<Ctx["platform"]>("desktop");
  const [push, setPush] = useState<PushState>("loading");
  const [kinds, setKinds] = useState<AlertKindView[]>([]);
  const [muted, setMutedState] = useState<string[]>([]);
  const [devices, setDevices] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alertTick, setAlertTick] = useState(0);
  const [lastReceived, setLastReceived] = useState<number | null>(null);

  // Environment, install prompt, service worker.
  useEffect(() => {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
    setPlatform(ios ? "ios" : /Android/.test(ua) ? "android" : "desktop");
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    const onBip = (e: Event) => {
      e.preventDefault();
      setBip(e as BIPEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setBip(null);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/admin-sw.js", { scope: "/admin_pro", updateViaCache: "none" })
        .then((r) => setReg(r))
        .catch(() => setPush("unsupported"));
      const onMsg = (e: MessageEvent) => {
        if (e.data?.type === "admin-alert") {
          setAlertTick((n) => n + 1);
          setLastReceived(Date.now());
        }
        if (e.data?.type === "admin-open" && typeof e.data.url === "string") {
          const u = new URL(e.data.url, location.origin);
          if (u.origin === location.origin && u.pathname.startsWith("/admin_pro")) router.push(u.pathname + u.search + u.hash);
        }
      };
      navigator.serviceWorker.addEventListener("message", onMsg);
      return () => {
        window.removeEventListener("beforeinstallprompt", onBip);
        window.removeEventListener("appinstalled", onInstalled);
        navigator.serviceWorker.removeEventListener("message", onMsg);
      };
    }
    setPush("unsupported");
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [router]);

  // Opening the app clears the icon's alert count.
  useEffect(() => {
    const clear = () => {
      const n = navigator as unknown as { clearAppBadge?: () => Promise<void> };
      if (document.visibilityState === "visible") n.clearAppBadge?.().catch(() => {});
    };
    clear();
    document.addEventListener("visibilitychange", clear);
    return () => document.removeEventListener("visibilitychange", clear);
  }, []);

  // Where this device stands with alerts.
  const refresh = useCallback(async () => {
    if (!reg) return;
    if (!("PushManager" in window) || !("Notification" in window)) {
      // iPhone and iPad allow alerts only for an installed app.
      setPush(platform === "ios" && !installed ? "needs-install" : "unsupported");
      return;
    }
    try {
      const sub = await reg.pushManager.getSubscription();
      const data = (await json(`/api/admin/push${sub ? `?endpoint=${encodeURIComponent(sub.endpoint)}` : ""}`)) as {
        publicKey: string;
        kinds: AlertKindView[];
        device: { muted: string[] } | null;
        devices: number;
      };
      setKinds(data.kinds);
      setDevices(data.devices);
      if (Notification.permission === "denied") return setPush("denied");
      if (sub && data.device) {
        setMutedState(data.device.muted);
        setPush("on");
      } else if (sub && Notification.permission === "granted") {
        // Subscribed in this browser but unknown to the server (keys changed,
        // or another person signed in here): register it again for this person.
        const j = sub.toJSON();
        const subKey = sub.options.applicationServerKey;
        const same = subKey && btoa(String.fromCharCode(...new Uint8Array(subKey))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") === data.publicKey.replace(/=+$/, "");
        if (!same) {
          await sub.unsubscribe().catch(() => {});
          setPush("off");
          return;
        }
        await json("/api/admin/push", { method: "POST", body: JSON.stringify({ endpoint: j.endpoint, keys: j.keys, label: deviceLabel() }) });
        setMutedState(data.kinds.filter((k) => !k.on).map((k) => k.key));
        setPush("on");
      } else setPush("off");
    } catch {
      setPush("off");
    }
  }, [reg, platform, installed]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const enable = useCallback(async () => {
    if (!reg) return;
    setBusy(true);
    setError(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setPush(perm === "denied" ? "denied" : "off");
        return;
      }
      const { publicKey } = (await json("/api/admin/push")) as { publicKey: string };
      let sub = await reg.pushManager.getSubscription();
      if (sub) await sub.unsubscribe().catch(() => {});
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      const j = sub.toJSON();
      await json("/api/admin/push", { method: "POST", body: JSON.stringify({ endpoint: j.endpoint, keys: j.keys, label: deviceLabel() }) });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Alerts could not be turned on.");
    } finally {
      setBusy(false);
    }
  }, [reg, refresh]);

  const disable = useCallback(async () => {
    if (!reg) return;
    setBusy(true);
    setError(null);
    try {
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await json("/api/admin/push", { method: "DELETE", body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
      setPush("off");
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [reg, refresh]);

  const setMuted = useCallback(
    async (next: string[]) => {
      if (!reg) return;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return;
      const prev = muted;
      setMutedState(next);
      try {
        await json("/api/admin/push", { method: "PATCH", body: JSON.stringify({ endpoint: sub.endpoint, muted: next }) });
      } catch (e) {
        setMutedState(prev);
        setError(e instanceof Error ? e.message : "Not saved");
      }
    },
    [reg, muted],
  );

  const sendTest = useCallback(async () => {
    try {
      const r = (await json("/api/admin/push/test", { method: "POST", body: "{}" })) as { results?: TestResult[] };
      return r.results ?? [];
    } catch (e) {
      setError(e instanceof Error ? e.message : "Not sent");
      return null;
    }
  }, []);

  const localTest = useCallback(async () => {
    try {
      if (!("Notification" in window)) return "This browser cannot show notifications.";
      if (Notification.permission !== "granted") return "Notifications are not allowed for this site in this browser.";
      const r = reg ?? (await navigator.serviceWorker.getRegistration("/admin_pro"));
      if (!r) return "The admin app is not set up in this browser yet. Reload the page.";
      await r.showNotification("Test from this device", { body: "If you can see this, your device shows TIBLOGICS alerts.", icon: "/pwa/admin-192.png", tag: "local-test" });
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Could not show a notification.";
    }
  }, [reg]);

  const install = useCallback(async () => {
    if (!bip) return false;
    await bip.prompt();
    const choice = await bip.userChoice.catch(() => ({ outcome: "dismissed" as const }));
    setBip(null);
    if (choice.outcome === "accepted") setInstalled(true);
    return choice.outcome === "accepted";
  }, [bip]);

  const value = useMemo<Ctx>(
    () => ({ installed, canInstall: !!bip, platform, install, push, kinds, muted, devices, busy, error, enable, disable, setMuted, sendTest, localTest, lastReceived, alertTick }),
    [installed, bip, platform, install, push, kinds, muted, devices, busy, error, enable, disable, setMuted, sendTest, localTest, lastReceived, alertTick],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useAdminApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useAdminApp outside AdminAppProvider");
  return c;
}
