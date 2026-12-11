"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import { BellRing, ChevronDown, ExternalLink, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Drawer } from "@/components/admin/ui";
import { activeHref, flattenNav, visibleSections, type NavItem, type NavSection } from "@/components/admin/shell/nav";
import { useAdminShell } from "@/components/admin/shell/AdminShellContext";
import { useAdminApp } from "@/components/admin/app/AdminApp";

// The admin sidebar: a light, quiet column (ivory, hairline edge), the
// current page lifted on a white card with an orange icon. Sections fold and
// remember it; one entry with sub-pages is open at a time.

const GROUPS_KEY = "tib.admin.navGroups";

function readGroups(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(GROUPS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function NavRow({
  item,
  current,
  collapsed,
  badge,
  expanded,
  onToggleExpand,
  onNavigate,
}: {
  item: NavItem;
  current: string | null;
  collapsed: boolean;
  badge?: number;
  expanded: boolean;
  onToggleExpand: () => void;
  onNavigate?: () => void;
}) {
  const subs = item.subItems ?? [];
  const hasSubs = subs.length > 1;
  const isSelf = current === item.href;
  const inBranch = isSelf || subs.some((s) => s.href === current);
  const Icon = item.icon;
  // With its submenu showing, the name folds and unfolds it (its own page is
  // the first sub-item). Icons-only sidebar: the name still opens the page.
  const folds = hasSubs && !collapsed && subs.some((s) => s.href === item.href);
  const rowCls = cn(
    "relative flex min-h-[44px] flex-1 items-center gap-3 rounded-[10px] text-left font-dm text-[14px] tracking-[-0.003em] transition-[background-color,color,box-shadow] duration-150 lg:min-h-[38px]",
    collapsed ? "justify-center px-0" : "px-2.5",
    inBranch
      ? "bg-white font-semibold text-[var(--a-ink)] shadow-[0_1px_2px_rgba(11,23,38,.06),0_0_0_1px_rgba(11,23,38,.05)]"
      : "font-medium text-[var(--a-ink-2)] hover:bg-[var(--a-surface-3)]/70 hover:text-[var(--a-ink)]",
  );
  const inner = (
    <>
      <Icon
        size={17}
        strokeWidth={inBranch ? 2.1 : 1.8}
        className={cn("shrink-0", inBranch ? "text-[var(--a-orange-text)]" : "text-[var(--a-ink-3)] group-hover:text-[var(--a-ink-2)]")}
        aria-hidden
      />
      {!collapsed ? <span className="min-w-0 flex-1 truncate">{item.label}</span> : null}
      {badge && badge > 0 ? (
        collapsed ? (
          <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-[var(--a-orange)]" aria-label={`${badge} new`} />
        ) : (
          <span className={cn("rounded-full bg-[var(--a-orange-text)] px-1.5 text-[11px] font-bold leading-[18px] text-white tabular-nums", hasSubs && !folds && "mr-10 lg:mr-7")}>
            {badge > 99 ? "99+" : badge}
          </span>
        )
      ) : null}
      {folds ? <ChevronDown size={14} className={cn("mr-0.5 shrink-0 text-[var(--a-ink-3)] transition-transform duration-150", !expanded && "-rotate-90")} aria-hidden /> : null}
    </>
  );

  return (
    <li>
      <div className="group relative flex items-center">
        {folds ? (
          <button type="button" onClick={onToggleExpand} aria-expanded={expanded} data-testid="nav-parent" className={rowCls}>
            {inner}
          </button>
        ) : (
          <Link
            href={item.href}
            onClick={onNavigate}
            aria-current={isSelf ? "page" : undefined}
            aria-label={collapsed ? item.label : undefined}
            title={collapsed ? item.label : undefined}
            className={rowCls}
          >
            {inner}
          </Link>
        )}
        {hasSubs && !collapsed && !folds ? (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-expanded={expanded}
            aria-label={`${expanded ? "Collapse" : "Expand"} ${item.label}`}
            className="absolute right-1 flex h-10 w-10 items-center justify-center rounded-md text-[var(--a-ink-3)] hover:bg-[var(--a-surface-3)] hover:text-[var(--a-ink)] lg:h-7 lg:w-7"
          >
            <ChevronDown size={14} className={cn("transition-transform duration-150", !expanded && "-rotate-90")} aria-hidden />
          </button>
        ) : null}
      </div>
      {hasSubs && !collapsed && expanded ? (
        <ul className="mb-2 ml-[19px] mt-1 flex flex-col gap-px border-l border-[var(--a-border)] pl-3" data-testid="nav-sub">
          {subs.map((sub) => {
            const on = current === sub.href;
            return (
              <li key={sub.href}>
                <Link
                  href={sub.href}
                  onClick={onNavigate}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex min-h-[40px] items-center gap-2.5 rounded-[8px] px-2 font-dm text-[13px] transition-colors duration-150 lg:min-h-[31px]",
                    on
                      ? "bg-white font-semibold text-[var(--a-ink)] shadow-[0_0_0_1px_rgba(11,23,38,.05)]"
                      : "text-[var(--a-ink-3)] hover:bg-[var(--a-surface-3)]/70 hover:text-[var(--a-ink)]",
                  )}
                >
                  <span aria-hidden className={cn("h-1.5 w-1.5 shrink-0 rounded-full", on ? "bg-[var(--a-orange)]" : "bg-[var(--a-border-strong)]")} />
                  <span className="truncate">{sub.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}

/** "Never miss a booking": shown until this device has alerts on. */
function AlertsNudge({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { push } = useAdminApp();
  const pathname = usePathname();
  if (push === "on" || push === "loading" || push === "unsupported" || pathname === "/admin_pro/alerts") return null;
  if (collapsed)
    return (
      <Link
        href="/admin_pro/alerts"
        onClick={onNavigate}
        aria-label="Turn on alerts"
        title="Turn on alerts"
        className="relative flex h-9 w-full items-center justify-center rounded-[10px] text-[var(--a-orange-text)] hover:bg-[var(--a-orange-bg)]"
      >
        <BellRing size={17} aria-hidden />
        <span className="absolute right-3 top-2 h-1.5 w-1.5 rounded-full bg-[var(--a-orange)]" aria-hidden />
      </Link>
    );
  return (
    <Link
      href="/admin_pro/alerts"
      onClick={onNavigate}
      data-testid="sidebar-alerts-nudge"
      className="mb-2 flex items-start gap-3 rounded-[14px] border border-[#F1D9C3] bg-gradient-to-br from-[#FFF8F1] to-[#FCEEDF] p-3 transition-shadow hover:shadow-[var(--a-shadow-raise)]"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white text-[var(--a-orange-text)] shadow-sm">
        <BellRing size={16} aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block font-dm text-[13px] font-semibold text-[var(--a-ink)]">Never miss a booking</span>
        <span className="mt-0.5 block font-dm text-[12px] leading-snug text-[var(--a-ink-3)]">
          {push === "needs-install" ? "Add the app to your Home Screen to get alerts." : "Turn on alerts on this device."}
        </span>
      </span>
    </Link>
  );
}

function SidebarBody({
  sections,
  collapsed,
  onToggleCollapsed,
  onNavigate,
  mobile,
}: {
  sections: NavSection[];
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  const { counts } = useAdminShell();

  const allHrefs = useMemo(() => flattenNav(sections).map((x) => x.href), [sections]);
  const current = activeHref(pathname, allHrefs);

  // Section collapse state (remembered) and per-item manual expansion.
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});
  // One menu open at a time: the one holding the current page, until another
  // is opened or it is folded.
  const branchOf = (href: string | null) =>
    href ? sections.flatMap((x) => x.items).find((i) => (i.subItems?.length ?? 0) > 1 && (i.href === href || i.subItems!.some((x) => x.href === href)))?.href ?? null : null;
  const [openItem, setOpenItem] = useState<string | null>(() => branchOf(current));
  useEffect(() => setClosedGroups(readGroups()), []);
  useEffect(() => {
    setOpenItem(branchOf(current));
    // A page in a folded section opens that section.
    const sec = sections.find((x) => x.items.some((i) => i.href === current || i.subItems?.some((y) => y.href === current)));
    if (sec)
      setClosedGroups((g) => {
        if (!g[sec.id]) return g;
        const next = { ...g, [sec.id]: false };
        try {
          window.localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleGroup = (id: string) =>
    setClosedGroups((g) => {
      const next = { ...g, [id]: !g[id] };
      try {
        window.localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

  const badgeFor = (href: string) =>
    href === "/admin_pro/appointments"
      ? counts.appointments
      : href === "/admin_pro/service-requests"
        ? counts.serviceRequests
        : href === "/admin_pro/communications"
          ? counts.support || undefined
          : undefined;

  return (
    <div className="a-sidebar flex h-full flex-col border-r border-[var(--a-border)] bg-[#FBFAF7] text-[var(--a-ink)]">
      {/* Brand */}
      <div className={cn("flex h-16 shrink-0 items-center", collapsed ? "justify-center px-2" : "justify-between pl-5 pr-3")}>
        <Link href="/admin_pro" onClick={onNavigate} className="flex items-center gap-2 rounded-md transition-opacity hover:opacity-90" aria-label="TIBLOGICS admin home">
          <Image src="/logo-mark.png" alt="" width={44} height={26} className="h-[22px] w-auto" priority />
          {!collapsed ? (
            <>
              <span className="font-dm text-[16px] font-bold tracking-[0.06em]" aria-hidden>
                <span className="text-[#13294B]">TIB</span>
                <span className="text-[#E8731C]">LOGICS</span>
              </span>
              <span className="rounded-md border border-[var(--a-border)] bg-white px-1.5 py-px font-dm text-[10px] font-semibold uppercase tracking-[.12em] text-[var(--a-ink-3)]">
                Admin
              </span>
            </>
          ) : null}
        </Link>
        {mobile && onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation"
            className="flex h-11 w-11 items-center justify-center rounded-md text-[var(--a-ink-3)] hover:bg-[var(--a-surface-3)] hover:text-[var(--a-ink)]"
          >
            <X size={20} aria-hidden />
          </button>
        ) : null}
        {!collapsed && onToggleCollapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--a-ink-3)] hover:bg-[var(--a-surface-3)] hover:text-[var(--a-ink)]"
          >
            <PanelLeftClose size={17} aria-hidden />
          </button>
        ) : null}
      </div>

      {/* Navigation */}
      <nav aria-label="Admin" className={cn("a-scroll-thin flex-1 overflow-y-auto pb-4 pt-1", collapsed ? "px-2" : "px-3")}>
        {sections.map((s, idx) => {
          const closed = !collapsed && !!closedGroups[s.id];
          // "Home" is one entry: no heading.
          const bare = s.id === "home";
          return (
            <div key={s.id} className={cn(idx > 0 && (collapsed ? "mt-2 border-t border-[var(--a-border)] pt-2" : "mt-5"))}>
              {!collapsed && !bare ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(s.id)}
                  aria-expanded={!closed}
                  className="group/sec mb-1 flex min-h-[40px] w-full items-center justify-between rounded-md px-2.5 py-1 text-left font-dm text-[10.5px] font-semibold uppercase tracking-[.14em] text-[var(--a-ink-3)] hover:text-[var(--a-ink)] lg:min-h-0"
                >
                  {s.label}
                  <ChevronDown size={12} className={cn("transition-[transform,opacity] duration-150 lg:opacity-0 lg:group-hover/sec:opacity-100", closed && "-rotate-90 lg:opacity-100")} aria-hidden />
                </button>
              ) : null}
              {!closed ? (
                <ul className="flex flex-col gap-0.5">
                  {s.items.map((item) => {
                    const expanded = openItem === item.href;
                    return (
                      <NavRow
                        key={item.href}
                        item={item}
                        current={current}
                        collapsed={collapsed}
                        badge={badgeFor(item.href)}
                        expanded={expanded}
                        onToggleExpand={() => setOpenItem(expanded ? null : item.href)}
                        onNavigate={onNavigate}
                      />
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}
      </nav>

      {/* Bottom: alerts nudge (until alerts are on here), site link, collapse */}
      <div className={cn("shrink-0 space-y-1 border-t border-[var(--a-border)]", collapsed ? "p-2" : "p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]")}>
        <AlertsNudge collapsed={collapsed} onNavigate={onNavigate} />
        {collapsed && onToggleCollapsed ? (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="flex h-9 w-full items-center justify-center rounded-[10px] text-[var(--a-ink-3)] hover:bg-[var(--a-surface-3)] hover:text-[var(--a-ink)]"
          >
            <PanelLeftOpen size={17} aria-hidden />
          </button>
        ) : null}
        <a
          href="/"
          target="_blank"
          rel="noopener"
          onClick={onNavigate}
          aria-label={collapsed ? "View website" : undefined}
          title={collapsed ? "View website" : undefined}
          className={cn(
            "flex h-11 items-center gap-2.5 rounded-[10px] font-dm text-[13px] font-medium text-[var(--a-ink-3)] hover:bg-[var(--a-surface-3)]/70 hover:text-[var(--a-ink)] lg:h-9",
            collapsed ? "justify-center" : "px-2.5",
          )}
        >
          <ExternalLink size={16} aria-hidden />
          {!collapsed ? "View website" : null}
        </a>
      </div>
    </div>
  );
}

export default function AdminSidebar() {
  const { data: session } = useSession();
  const { collapsed, toggleCollapsed, mobileNavOpen, setMobileNavOpen } = useAdminShell();
  const viewer = {
    isAdmin: session?.user?.isAdmin ?? false,
    isOwner: session?.user?.isOwner ?? false,
    permissions: (session?.user?.permissions as string[] | undefined) ?? [],
  };
  const sections = useMemo(() => visibleSections(viewer), [viewer.isAdmin, viewer.isOwner, viewer.permissions.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const pathname = usePathname();

  // Close the mobile drawer on navigation.
  useEffect(() => setMobileNavOpen(false), [pathname, setMobileNavOpen]);

  return (
    <>
      <aside className="hidden shrink-0 transition-[width] duration-150 lg:block" style={{ width: collapsed ? "var(--a-sidebar-w-collapsed)" : "var(--a-sidebar-w)" }}>
        <SidebarBody sections={sections} collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </aside>
      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        side="left"
        width="min(300px, 86vw)"
        hideHeader
        ariaLabel="Admin navigation"
        className="bg-[#FBFAF7] lg:hidden"
      >
        <SidebarBody sections={sections} collapsed={false} mobile onNavigate={() => setMobileNavOpen(false)} />
      </Drawer>
    </>
  );
}
