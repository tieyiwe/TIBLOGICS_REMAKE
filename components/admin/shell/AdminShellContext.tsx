"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { rememberRecent } from "./CommandPalette";
import { isAway, watchActivity } from "@/lib/client/activity";

export type NotifType = "appointment" | "contact" | "service_request" | "partnership" | "waitlist" | "task" | "finance";
export type NotifItem = { id: string; type: NotifType; title: string; subtitle: string; href: string; createdAt: string };

type ShellState = {
  collapsed: boolean;
  toggleCollapsed: () => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (v: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  notifications: NotifItem[];
  /** Cheap nav badges derived from the notifications feed (pending, last 7 days). */
  counts: { appointments: number; serviceRequests: number; support: number };
};

const COLLAPSE_KEY = "tib.admin.sidebarCollapsed";

const Ctx = createContext<ShellState | null>(null);

export function useAdminShell(): ShellState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdminShell must be used inside <AdminShellProvider>");
  return v;
}

export function AdminShellProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotifItem[]>([]);
  // Learner support requests waiting for the team (0 for staff without learner access).
  const [supportWaiting, setSupportWaiting] = useState(0);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {}
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      const next = !c;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  }, []);

  // One poll of the existing notifications feed serves the bell and the nav badges.
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch("/api/admin/notifications");
        if (res.ok && alive) {
          const data = await res.json();
          setNotifications(data.items ?? []);
        }
      } catch {}
      try {
        const res = await fetch("/api/admin/communications/support/count", { cache: "no-store" });
        if (res.ok && alive) setSupportWaiting(Math.max(0, Number((await res.json()).waiting) || 0));
      } catch {}
    }
    load();
    watchActivity();
    // Not while the tab is hidden or nobody has touched it for 15 minutes (an
    // admin tab left open kept the database awake all night); at once when
    // they come back.
    const t = setInterval(() => {
      if (!isAway(15 * 60_000)) void load();
    }, 60000);
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    // An alert arrived (the admin app's service worker): refresh at once.
    const onSw = (e: MessageEvent) => {
      if (e.data?.type === "admin-alert") void load();
    };
    navigator.serviceWorker?.addEventListener("message", onSw);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
      navigator.serviceWorker?.removeEventListener("message", onSw);
    };
  }, []);

  // Recent pages for the command palette.
  const pathname = usePathname();
  useEffect(() => {
    if (pathname && pathname.startsWith("/admin_pro")) rememberRecent(pathname);
  }, [pathname]);

  // Global Cmd/Ctrl+K.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const counts = useMemo(
    () => ({
      appointments: notifications.filter((n) => n.type === "appointment").length,
      serviceRequests: notifications.filter((n) => n.type === "service_request").length,
      support: supportWaiting,
    }),
    [notifications, supportWaiting],
  );

  const value = useMemo<ShellState>(
    () => ({
      collapsed,
      toggleCollapsed,
      mobileNavOpen,
      setMobileNavOpen,
      paletteOpen,
      setPaletteOpen,
      notifications,
      counts,
    }),
    [collapsed, toggleCollapsed, mobileNavOpen, paletteOpen, notifications, counts],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
