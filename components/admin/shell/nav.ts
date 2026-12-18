import type { ElementType } from "react";
import { can } from "@/lib/admin/permissions";
import {
  BookCheck,
  LayoutDashboard,
  Rocket,
  BarChart2,
  FolderKanban,
  ListChecks,
  Wallet,
  Receipt,
  PiggyBank,
  RefreshCw,
  Calendar,
  Users,
  Search,
  Radar,
  Wand2,
  FileText,
  DollarSign,
  Settings,
  FileEdit,
  BookOpen,
  Bot,
  Mail,
  Briefcase,
  Sparkles,
  ShoppingBag,
  GraduationCap,
  KeyRound,
  Gauge,
  TrendingUp,
  CalendarDays,
  Link2,
  Palette,
  UsersRound,
  Layers,
  MessagesSquare,
  Radio,
  Clapperboard,
  Handshake,
  Hourglass,
  Contact,
  UserSearch,
  Activity,
  Eye,
  Megaphone,
  Magnet,
  MessageSquareText,
  ScrollText,
  ShieldCheck,
  TicketPercent,
  LifeBuoy,
  Award,
  ClipboardCheck,
  BadgeCheck,
  MessageSquareQuote,
  MousePointerClick,
  BellRing,
} from "lucide-react";

export interface NavSubItem {
  label: string;
  href: string;
  icon: ElementType;
  /** Extra words the command palette matches on. */
  keywords?: string;
}

export interface NavItem {
  label: string;
  href: string;
  icon: ElementType;
  subItems?: NavSubItem[];
  /** Extra words the command palette matches on. */
  keywords?: string;
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

// The menu: nine short sections, related pages folded under one entry (its
// first sub-item is its own page). Every admin page stays reachable here and
// in the command palette (Ctrl K), which also matches the keywords.
export const NAV_SECTIONS: NavSection[] = [
  {
    id: "home",
    label: "Home",
    items: [{ label: "Today", href: "/admin_pro", icon: LayoutDashboard, keywords: "home dashboard today inbox needs you" }],
  },
  {
    id: "work",
    label: "Work",
    items: [
      {
        label: "Appointments",
        href: "/admin_pro/appointments",
        icon: Calendar,
        keywords: "bookings meetings calendar consultation",
        subItems: [
          { label: "All appointments", href: "/admin_pro/appointments", icon: Calendar },
          { label: "Availability", href: "/admin_pro/appointments/availability", icon: Settings, keywords: "hours days blocked dates" },
        ],
      },
      {
        label: "Inbox",
        href: "/admin_pro/communications",
        icon: MessageSquareText,
        keywords: "message learners email broadcast inbox communications",
        subItems: [
          { label: "Messages", href: "/admin_pro/communications", icon: MessageSquareText },
          { label: "Learner support", href: "/admin_pro/communications/support", icon: LifeBuoy, keywords: "help desk tickets need help questions" },
        ],
      },
      {
        label: "Requests",
        href: "/admin_pro/service-requests",
        icon: Briefcase,
        keywords: "service requests partnerships waitlist",
        subItems: [
          { label: "Service requests", href: "/admin_pro/service-requests", icon: Briefcase },
          { label: "Partnerships", href: "/admin_pro/partnerships", icon: Handshake },
          { label: "Waitlist", href: "/admin_pro/waitlist", icon: Hourglass },
        ],
      },
      {
        label: "Command Center",
        href: "/admin_pro/command-center",
        icon: Rocket,
        keywords: "command center projects tasks kanban timeline gantt my work notes milestones",
        subItems: [
          { label: "All projects", href: "/admin_pro/command-center", icon: FolderKanban },
          { label: "My work", href: "/admin_pro/command-center/my-work", icon: ListChecks },
          { label: "Calendar", href: "/admin_pro/command-center/calendar", icon: CalendarDays },
          { label: "Updates", href: "/admin_pro/command-center/updates", icon: Megaphone },
          { label: "Sync", href: "/admin_pro/command-center/sync", icon: RefreshCw },
        ],
      },
      {
        label: "SOPs",
        href: "/admin_pro/sops",
        icon: BookCheck,
        keywords: "procedures playbook checklist how to process standard operating",
        subItems: [
          { label: "All SOPs", href: "/admin_pro/sops", icon: BookCheck },
          { label: "Client services", href: "/admin_pro/sops/area/client", icon: Briefcase },
          { label: "Scanners & tools", href: "/admin_pro/sops/area/tools", icon: Search },
          { label: "Sales & growth", href: "/admin_pro/sops/area/sales", icon: TrendingUp },
          { label: "ARFA · AI Academy", href: "/admin_pro/sops/area/academy", icon: GraduationCap },
          { label: "Operations", href: "/admin_pro/sops/area/ops", icon: Settings },
        ],
      },
    ],
  },
  {
    id: "sales",
    label: "Sales & growth",
    items: [
      {
        label: "Growth",
        href: "/admin_pro/growth",
        icon: TrendingUp,
        keywords: "marketing growth hub",
        subItems: [
          { label: "Hub", href: "/admin_pro/growth", icon: TrendingUp },
          { label: "Leads", href: "/admin_pro/growth/leads", icon: UserSearch, keywords: "crm pipeline hot leads" },
          { label: "Content", href: "/admin_pro/growth/content", icon: Sparkles, keywords: "content kits emails ads" },
          { label: "Campaigns", href: "/admin_pro/growth/campaigns", icon: Megaphone, keywords: "marketing campaign launch" },
          { label: "Acquisition", href: "/admin_pro/growth/acquire", icon: Magnet, keywords: "landing pages lead magnets referrals" },
          { label: "Links & attribution", href: "/admin_pro/growth/links", icon: Link2 },
          { label: "Brand & audiences", href: "/admin_pro/growth/settings", icon: Palette },
        ],
      },
      {
        label: "Contacts",
        href: "/admin_pro/contacts",
        icon: Contact,
        keywords: "people customers",
        subItems: [
          { label: "All contacts", href: "/admin_pro/contacts", icon: Contact },
          { label: "Prospects", href: "/admin_pro/prospects", icon: Users },
          { label: "Reviews", href: "/admin_pro/reviews", icon: MessageSquareQuote, keywords: "testimonials ratings social proof invite" },
        ],
      },
      {
        label: "AI agents",
        href: "/admin_pro/agents",
        icon: Bot,
        keywords: "ai agents aria rex nova",
        subItems: [
          { label: "All agents", href: "/admin_pro/agents", icon: Sparkles },
          { label: "Aria · Marketing", href: "/admin_pro/agents/aria", icon: Bot },
          { label: "Rex · Sales", href: "/admin_pro/agents/rex", icon: Bot },
          { label: "Nova · Operations", href: "/admin_pro/agents/nova", icon: Bot },
        ],
      },
    ],
  },
  {
    id: "money",
    label: "Money",
    items: [
      { label: "Revenue", href: "/admin_pro/revenue", icon: DollarSign, keywords: "money sales payments" },
      {
        label: "Finance",
        href: "/admin_pro/command-center/finance",
        icon: Wallet,
        keywords: "income expenses profit budget tax invoices accounting p&l",
        subItems: [
          { label: "Overview", href: "/admin_pro/command-center/finance", icon: BarChart2 },
          { label: "Income", href: "/admin_pro/command-center/finance/income", icon: DollarSign },
          { label: "Expenses", href: "/admin_pro/command-center/finance/expenses", icon: Receipt },
          { label: "Budgets", href: "/admin_pro/command-center/finance/budgets", icon: PiggyBank },
          { label: "Reports & taxes", href: "/admin_pro/command-center/finance/reports", icon: FileText },
        ],
      },
      {
        label: "Store",
        href: "/admin_pro/shop",
        icon: ShoppingBag,
        keywords: "shop products orders",
        subItems: [
          { label: "Products & orders", href: "/admin_pro/shop", icon: ShoppingBag },
          { label: "Promotions", href: "/admin_pro/promotions", icon: TicketPercent, keywords: "discount sale coupon promo code referral" },
        ],
      },
    ],
  },
  {
    id: "tools",
    label: "Scanners & tools",
    items: [
      {
        label: "Scanners",
        href: "/admin_pro/scanner-leads",
        icon: Radar,
        keywords: "website scanner leads ai agent readiness reports",
        subItems: [
          { label: "Website scanner", href: "/admin_pro/scanner-leads", icon: Search },
          { label: "AI agent readiness", href: "/admin_pro/scanner-leads/agent-ready", icon: Bot, keywords: "robots llms crawler" },
          { label: "Paid deliveries", href: "/admin_pro/scanner-leads/deliveries", icon: Mail, keywords: "report kit email resend receipt lost not received copies" },
        ],
      },
      {
        label: "Tools",
        href: "/admin_pro/tools",
        icon: Wand2,
        keywords: "tools usage",
        subItems: [
          { label: "Tool analytics", href: "/admin_pro/tools", icon: Activity },
          { label: "Readiness monitor", href: "/admin_pro/monitor", icon: Radar },
          { label: "Toolkit live", href: "/admin_pro/toolkit", icon: Wand2 },
          { label: "Blueprints", href: "/admin_pro/blueprints", icon: FileText, keywords: "automation blueprints" },
          { label: "AI answers", href: "/admin_pro/ai-answers", icon: Activity, keywords: "answer tracker chatgpt visibility" },
          { label: "AI receptionists", href: "/admin_pro/ai-receptionist", icon: Wand2, keywords: "chatbot receptionist embed leads" },
          { label: "AI policy kits", href: "/admin_pro/ai-policy", icon: FileText, keywords: "policy kit quiz staff" },
          { label: "Test access", href: "/admin_pro/test-access", icon: KeyRound },
        ],
      },
    ],
  },
  {
    id: "learn",
    label: "ARFA · AI Academy",
    items: [
      { label: "Academy", href: "/admin_pro/learn", icon: GraduationCap, keywords: "arfa ai academy learning tracks lessons capstones" },
      {
        label: "Learners",
        href: "/admin_pro/learn/learners",
        icon: Users,
        keywords: "students arfa",
        subItems: [
          { label: "All learners", href: "/admin_pro/learn/learners", icon: Users },
          { label: "Progress & completions", href: "/admin_pro/learn/progress", icon: TrendingUp, keywords: "completions stalled inactive come back nudge emails reminders progress" },
        ],
      },
      { label: "Scholarships", href: "/admin_pro/learn/scholarships", icon: Award, keywords: "tilo vision scholarship award applications donations sponsors partners donate fund" },
      {
        label: "Exams & certificates",
        href: "/admin_pro/learn/exams",
        icon: ClipboardCheck,
        keywords: "exam results attempts scores certificate designs issued",
        subItems: [
          { label: "Exams", href: "/admin_pro/learn/exams", icon: ClipboardCheck },
          { label: "Certificates", href: "/admin_pro/learn/certificates", icon: BadgeCheck },
        ],
      },
      {
        label: "Teams & cohorts",
        href: "/admin_pro/learn/teams",
        icon: UsersRound,
        keywords: "organizations groups",
        subItems: [
          { label: "Teams", href: "/admin_pro/learn/teams", icon: UsersRound },
          { label: "Cohorts", href: "/admin_pro/learn/cohorts", icon: Layers },
        ],
      },
      {
        label: "Community & live",
        href: "/admin_pro/learn/community",
        icon: MessagesSquare,
        keywords: "forum reports live sessions",
        subItems: [
          { label: "Community", href: "/admin_pro/learn/community", icon: MessagesSquare },
          { label: "Live sessions", href: "/admin_pro/learn/live", icon: Radio },
        ],
      },
      {
        label: "Videos & tutor",
        href: "/admin_pro/learn/videos",
        icon: Clapperboard,
        keywords: "lesson videos ai tutor",
        subItems: [
          { label: "Videos", href: "/admin_pro/learn/videos", icon: Clapperboard },
          { label: "AI tutor", href: "/admin_pro/learn/tutor", icon: Bot },
        ],
      },
    ],
  },
  {
    id: "content",
    label: "Content",
    items: [
      {
        label: "AI Times",
        href: "/admin_pro/blog",
        icon: BookOpen,
        keywords: "posts articles blog",
        subItems: [
          { label: "All posts", href: "/admin_pro/blog", icon: FileEdit },
          { label: "News agent", href: "/admin_pro/blog/news-agent", icon: Bot },
          { label: "Comments", href: "/admin_pro/blog/comments", icon: MessagesSquare },
          { label: "AI vs Humans", href: "/admin_pro/blog/ai-traffic", icon: Bot },
        ],
      },
      { label: "Newsletter", href: "/admin_pro/newsletter", icon: Mail },
      { label: "Events", href: "/admin_pro/events", icon: CalendarDays, keywords: "training workshops" },
    ],
  },
  {
    id: "insights",
    label: "Insights",
    items: [
      {
        label: "Analytics",
        href: "/admin_pro/analytics",
        icon: BarChart2,
        keywords: "owner analytics kpi traffic visitors",
        subItems: [
          { label: "Overview", href: "/admin_pro/analytics", icon: BarChart2 },
          { label: "Visitors", href: "/admin_pro/analytics/visitors", icon: Eye },
          { label: "Feature usage", href: "/admin_pro/analytics/usage", icon: MousePointerClick, keywords: "clicks buttons pages most used features" },
        ],
      },
      { label: "AI usage", href: "/admin_pro/ai-usage", icon: Gauge, keywords: "tokens cost llm spend" },
      { label: "Audit log", href: "/admin_pro/audit", icon: ScrollText, keywords: "activity history security" },
    ],
  },
  {
    id: "admin",
    label: "Admin",
    items: [
      { label: "Team & roles", href: "/admin_pro/team", icon: ShieldCheck, keywords: "staff team collaborators roles permissions access invite activity footprint logs" },
      {
        label: "Settings",
        href: "/admin_pro/settings",
        icon: Settings,
        keywords: "booking notifications integrations password",
        subItems: [
          { label: "General", href: "/admin_pro/settings", icon: Settings },
          { label: "Alerts & app", href: "/admin_pro/alerts", icon: BellRing, keywords: "notifications push install phone app alerts" },
          { label: "Hosting usage", href: "/admin_pro/settings/usage", icon: Gauge, keywords: "replit credits database storage cron jobs cost" },
        ],
      },
    ],
  },
];

// Maps nav hrefs to the permission key required to see them. Carried over
// verbatim from the previous sidebar; entries marked (inherited) are routes
// that used to be sub-items or are new links, and take their parent's key so
// visibility is unchanged.
export const NAV_PERMISSION_MAP: Record<string, string> = {
  "/admin_pro/command-center": "command_center",
  "/admin_pro/command-center/kanban": "command_center", // (inherited)
  "/admin_pro/command-center/timeline": "command_center", // (inherited)
  "/admin_pro/command-center/list": "command_center", // (inherited)
  "/admin_pro/command-center/sync": "command_center", // (inherited)
  "/admin_pro/command-center/my-work": "command_center",
  "/admin_pro/command-center/calendar": "command_center",
  "/admin_pro/command-center/updates": "command_center",
  // Money: its own permission (owner and admins always), see
  // lib/admin/command-center/permissions.ts.
  "/admin_pro/command-center/finance": "finance",
  "/admin_pro/command-center/finance/income": "finance",
  "/admin_pro/command-center/finance/expenses": "finance",
  "/admin_pro/command-center/finance/budgets": "finance",
  "/admin_pro/command-center/finance/reports": "finance",
  "/admin_pro/appointments": "appointments",
  "/admin_pro/appointments/availability": "appointments", // (inherited)
  "/admin_pro/contacts": "contacts",
  // Reviews and testimonials (lib/reviews): the contacts area.
  "/admin_pro/reviews": "contacts",
  "/admin_pro/prospects": "prospects",
  "/admin_pro/scanner-leads": "scanner_leads",
  "/admin_pro/scanner-leads/agent-ready": "scanner_leads", // (inherited)
  "/admin_pro/scanner-leads/deliveries": "scanner_leads", // (inherited)
  "/admin_pro/tools": "tools",
  "/admin_pro/monitor": "tools",
  "/admin_pro/toolkit": "tools",
  "/admin_pro/blueprints": "tools",
  "/admin_pro/ai-answers": "tools",
  "/admin_pro/ai-receptionist": "tools",
  "/admin_pro/ai-policy": "tools",
  "/admin_pro/test-access": "tools",
  "/admin_pro/revenue": "revenue",
  "/admin_pro/blog": "blog",
  "/admin_pro/blog/news-agent": "blog", // (inherited)
  "/admin_pro/blog/comments": "blog", // (inherited)
  "/admin_pro/blog/ai-traffic": "blog", // (inherited)
  "/admin_pro/newsletter": "blog",
  "/admin_pro/service-requests": "service_requests",
  "/admin_pro/partnerships": "service_requests",
  "/admin_pro/waitlist": "service_requests",
  "/admin_pro/shop": "shop",
  "/admin_pro/learn": "events",
  "/admin_pro/learn/learners": "learners",
  "/admin_pro/learn/progress": "learners",
  "/admin_pro/learn/scholarships": "learners",
  "/admin_pro/learn/exams": "learners",
  "/admin_pro/learn/certificates": "events",
  "/admin_pro/learn/live": "events",
  "/admin_pro/learn/teams": "events", // (inherited, new link)
  "/admin_pro/learn/cohorts": "events", // (inherited, new link)
  "/admin_pro/learn/community": "events", // (inherited, new link)
  "/admin_pro/learn/videos": "events", // (inherited, new link)
  "/admin_pro/learn/tutor": "events", // (inherited, new link)
  "/admin_pro/analytics": "analytics",
  "/admin_pro/analytics/visitors": "analytics",
  "/admin_pro/analytics/usage": "analytics",
  "/admin_pro/agents": "agents",
  "/admin_pro/agents/aria": "agents", // (inherited)
  "/admin_pro/agents/rex": "agents", // (inherited)
  "/admin_pro/agents/nova": "agents", // (inherited)
  "/admin_pro/settings": "settings",
  "/admin_pro/settings/usage": "__admin__",
  // Alerts & app: every staff member manages their own devices.
  "/admin_pro/alerts": "__staff__",
  "/admin_pro/ai-usage": "ai_usage",
  // Team & Roles (lib/admin/permissions.ts "team").
  "/admin_pro/team": "team",
  "/admin_pro/team/activity": "team",
  // Growth: the section and its lead workspace are open to the "growth"
  // permission; content, scheduling, links and brand settings need
  // "growth_content" (admins always).
  "/admin_pro/growth": "growth",
  "/admin_pro/growth/leads": "growth",
  "/admin_pro/growth/content": "growth_content",
  "/admin_pro/growth/links": "growth_content",
  "/admin_pro/growth/settings": "growth_content",
  "/admin_pro/growth/campaigns": "growth_content",
  "/admin_pro/growth/campaigns/new": "growth_content",
  "/admin_pro/growth/acquire": "growth_content",
  // People / ops: each its own Team & Roles feature (admins always).
  "/admin_pro/communications": "communications",
  // Support requests: readable by staff with learner access (lib/learn/account-status/admin-auth).
  "/admin_pro/communications/support": "learners",
  "/admin_pro/audit": "audit",
  // Promotions change what customers pay: the "promotions" feature, and
  // turning one on also needs "promotions.publish".
  "/admin_pro/promotions": "promotions",
  "/admin_pro/promotions/new": "promotions",
};

export type NavViewer = { isAdmin: boolean; isOwner?: boolean; permissions: string[] };

/** Same rule as the server (lib/admin/permissions.ts `can`, proxy.ts). */
export function canSee(href: string, viewer: NavViewer): boolean {
  const required = NAV_PERMISSION_MAP[href];
  if (!required) return true; // dashboard and unlisted items always visible
  if (required === "__admin_only__") return can(viewer, "__admin__");
  return can(viewer, required);
}

export function visibleSections(viewer: NavViewer): NavSection[] {
  return NAV_SECTIONS.map((s) => ({
    ...s,
    items: s.items.flatMap((item): NavItem[] => {
      const subs = item.subItems?.filter((sub) => canSee(sub.href, viewer));
      const self = canSee(item.href, viewer);
      if (!self && !subs?.length) return [];
      // A folded entry whose own page this person cannot open leads to the
      // first page inside it they can.
      return [{ ...item, href: self ? item.href : subs![0].href, subItems: subs }];
    }),
  })).filter((s) => s.items.length > 0);
}

/** Every reachable href in the given sections, flattened (items + sub-items). */
export function flattenNav(sections: NavSection[]) {
  const out: { label: string; href: string; icon: ElementType; section: string; parent?: string; keywords?: string }[] = [];
  const seen = new Set<string>();
  for (const s of sections) {
    for (const item of s.items) {
      if (!seen.has(item.href)) {
        seen.add(item.href);
        out.push({ label: item.label, href: item.href, icon: item.icon, section: s.label, keywords: item.keywords });
      }
      for (const sub of item.subItems ?? []) {
        if (seen.has(sub.href)) continue;
        seen.add(sub.href);
        out.push({ label: `${item.label}: ${sub.label}`, href: sub.href, icon: sub.icon, section: s.label, parent: item.label, keywords: sub.keywords });
      }
    }
  }
  return out;
}

/** Longest nav href that the pathname sits under (most specific wins). */
export function activeHref(pathname: string, hrefs: string[]): string | null {
  let best: string | null = null;
  for (const h of hrefs) {
    const hit = h === "/admin_pro" ? pathname === "/admin_pro" : pathname === h || pathname.startsWith(h + "/");
    if (hit && (!best || h.length > best.length)) best = h;
  }
  return best;
}
