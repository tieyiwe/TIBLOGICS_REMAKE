"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Briefcase, Calendar, LayoutDashboard, Menu, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";
import { canSee } from "./nav";
import { useAdminShell } from "./AdminShellContext";

// Phones (and the installed phone app): the four places checked most, one
// thumb away, with their waiting counts; "Menu" opens everything else.
const TABS = [
  { href: "/admin_pro", label: "Today", icon: LayoutDashboard, exact: true },
  { href: "/admin_pro/appointments", label: "Bookings", icon: Calendar },
  { href: "/admin_pro/communications", label: "Inbox", icon: MessageSquareText },
  { href: "/admin_pro/service-requests", label: "Requests", icon: Briefcase },
];

export function MobileTabBar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { counts, setMobileNavOpen, mobileNavOpen } = useAdminShell();
  const viewer = {
    isAdmin: session?.user?.isAdmin ?? false,
    isOwner: session?.user?.isOwner ?? false,
    permissions: (session?.user?.permissions as string[] | undefined) ?? [],
  };
  const tabs = TABS.filter((t) => canSee(t.href, viewer));
  const count = (href: string) =>
    href === "/admin_pro/appointments" ? counts.appointments : href === "/admin_pro/service-requests" ? counts.serviceRequests : href === "/admin_pro/communications" ? counts.support : 0;

  return (
    <nav
      aria-label="Quick navigation"
      data-testid="admin-tabbar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--a-border)] bg-[#FBFAF7]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around px-2">
        {tabs.map((t) => {
          const on = t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(t.href + "/");
          const n = count(t.href);
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={cn("relative flex h-[58px] flex-col items-center justify-center gap-1 font-dm text-[11px] font-medium", on ? "text-[var(--a-ink)]" : "text-[var(--a-ink-3)]")}
              >
                <span className={cn("relative flex h-7 w-12 items-center justify-center rounded-full transition-colors", on && "bg-[var(--a-orange-bg)]")}>
                  <t.icon size={19} strokeWidth={on ? 2.2 : 1.8} className={on ? "text-[var(--a-orange-text)]" : ""} aria-hidden />
                  {n > 0 ? (
                    <span className="absolute -right-0.5 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[var(--a-orange-text)] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#FBFAF7]">
                      {n > 99 ? "99+" : n}
                    </span>
                  ) : null}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
        <li className="flex-1">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-expanded={mobileNavOpen}
            className="flex h-[58px] w-full flex-col items-center justify-center gap-1 font-dm text-[11px] font-medium text-[var(--a-ink-3)]"
          >
            <span className="flex h-7 w-12 items-center justify-center">
              <Menu size={19} strokeWidth={1.8} aria-hidden />
            </span>
            Menu
          </button>
        </li>
      </ul>
    </nav>
  );
}
