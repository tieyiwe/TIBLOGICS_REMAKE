"use client";

import PromoBanner from "@/components/promo/PromoBanner";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, MessageCircle, X, ArrowRight, Radar, Search, BotMessageSquare, Sparkles, MessagesSquare, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useFocusTrap } from "@/lib/a11y/useFocusTrap";
import Image from "next/image";
import ScanDialog, { openScan } from "./ScanDialog";

// The site header: a quiet bar (the mark and a crisp wordmark, five main
// links, a "Tools" menu (the tools themselves, then events and the store), the language and one call to action), and the
// phone menu. `key` is the dictionary key (site.nav.*).
const mainLinks = [
  { key: "services", href: "/services" },
  { key: "products", href: "/products" },
  { key: "learningBox", href: "/arfa" },
  { key: "aiTimes", href: "/ai-times" },
  { key: "about", href: "/about" },
];
/** The tools listed straight in the header's Tools menu (the always-available ones). */
/**
 * The Tools menu, in the order that sells: something a business can use
 * today (the receptionist, featured), then the quick checks that show them a
 * problem, then the team kit. The planning tools (cost calculator, blueprint,
 * monitor) are one click away under "See all tools", so the menu stays short.
 */
const menuTools = [
  { key: "receptionist", href: "/tools/ai-receptionist", icon: MessagesSquare, color: "#2251A3", featured: true },
  { key: "answers", href: "/tools/ai-answers", icon: Sparkles, color: "#B8500A" },
  { key: "scanner", href: "/tools/scanner", icon: Search, color: "#2251A3" },
  { key: "agentReady", href: "/tools/ai-agent-ready", icon: BotMessageSquare, color: "#0E7C66" },
  { key: "policy", href: "/tools/ai-policy", icon: ShieldCheck, color: "#0E7C66" },
];
const resourceLinks = [
  { key: "tools", href: "/tools", desc: "site.nav.toolsDesc" },
  { key: "events", href: "/events", desc: "site.nav.eventsDesc" },
  { key: "store", href: "/store", desc: "site.nav.storeDesc" },
];
/** The scan button's live dot: a quiet signal that this is something to try now. */
function LiveDot() {
  return (
    <span className="relative flex h-2 w-2" aria-hidden>
      <span className="absolute inline-flex h-full w-full rounded-full bg-[#E8731C] opacity-50 motion-safe:animate-ping" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#E8731C]" />
    </span>
  );
}

// The phone menu lists everything, in this order.
const drawerLinks = [...mainLinks.slice(0, 2), resourceLinks[0], mainLinks[2], mainLinks[3], resourceLinks[1], resourceLinks[2], mainLinks[4]];

/** The mark and the wordmark: sharp at any size (the old logo was a square image with small text). */
export function Wordmark({ dark = false, className = "" }: { dark?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Image src="/logo-mark.png" alt="" width={44} height={26} priority className="h-[22px] w-auto sm:h-[26px]" />
      <span className="font-dm text-[17px] font-bold tracking-[0.06em] sm:text-[19px]" aria-hidden="true">
        <span className={dark ? "text-white" : "text-[#13294B]"}>TIB</span>
        <span className="text-[#E8731C]">LOGICS</span>
      </span>
    </span>
  );
}

// "AI Academy" runs on ARFA (AI Readiness For All): the small tag makes the
// platform name visible wherever the academy is linked.
function ArfaPill() {
  return (
    <span
      className="ml-1.5 inline-block rounded-full border border-[#E8731C]/30 bg-[#FFF6EE] px-1.5 py-px align-middle text-[9.5px] font-black leading-tight tracking-tight text-[#13294B]"
      title="ARFA: AI Readiness For All"
    >
      AR<span className="text-[#E8731C]">FA</span>
    </span>
  );
}

export default function Nav() {
  const pathname = usePathname();
  const t = useT();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resOpen, setResOpen] = useState(false);
  const resRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 8);
    handler();
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setResOpen(false);
  }, [pathname]);

  // The Resources menu closes on a click outside or Escape.
  useEffect(() => {
    if (!resOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!resRef.current?.contains(e.target as Node)) setResOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setResOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [resOpen]);

  // The header's real height (it changes with the promotion banner, the
  // screen width and zoom) as --site-header-h, so bars that stick below it
  // (the article reading bar, page menus) sit flush against it.
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--site-header-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--site-header-h");
    };
  }, []);

  // The open drawer is a modal dialog: focus stays inside, Escape closes it,
  // and focus returns to the menu button.
  const drawerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(drawerRef, mobileOpen);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(href + "/");
  }
  const resActive = resourceLinks.some((l) => isActive(l.href));

  const linkCls = (active: boolean) =>
    cn(
      "relative whitespace-nowrap rounded-full px-3 py-2 font-dm text-[14px] font-medium transition-colors duration-200",
      active ? "text-[#0B1726]" : "text-[#4A5A6E] hover:text-[#0B1726]",
    );

  return (
    <>
      <header
        ref={headerRef}
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-[background,box-shadow,border-color] duration-300",
          scrolled ? "border-b border-[#E7E2DA] bg-[#FBFAF7]/90 shadow-[0_1px_0_rgba(11,23,38,0.02),0_8px_24px_-16px_rgba(11,23,38,0.18)] backdrop-blur-md" : "border-b border-transparent bg-[#FBFAF7]/80 backdrop-blur-sm",
        )}
      >
        {/* Live promotion banner (admin: /admin_pro/promotions). */}
        <PromoBanner />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4 sm:h-[76px]">
            <Link href="/" className="flex flex-shrink-0 items-center" aria-label={t("site.nav.home")} data-testid="site-logo">
              <Wordmark />
            </Link>

            {/* Phone menu button (first in the page order after the logo; hidden from xl up) */}
            <button
              className="order-last rounded-full p-2 text-[#0B1726] transition-colors hover:bg-[#F1ECE4] xl:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label={t("site.nav.openMenu")}
              aria-expanded={mobileOpen}
            >
              <Menu size={22} />
            </button>

            {/* Phones: the scan button stays in the bar, next to the menu. */}
            <button
              type="button"
              onClick={openScan}
              aria-haspopup="dialog"
              data-testid="nav-scan-mobile"
              data-track="cta-scan-nav-mobile"
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#E8731C]/35 bg-[#FFF6EE] px-3 py-1.5 font-dm text-[13px] font-semibold text-[#0B1726] transition-colors hover:bg-[#FDEBDC] xl:hidden"
            >
              <LiveDot />
              {t("site.scan.navShort")}
            </button>

            {/* Desktop navigation */}
            <nav aria-label={t("site.nav.main")} className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 xl:flex">
              {mainLinks.slice(0, 3).map((link) => (
                <Link key={link.key} href={link.href} className={linkCls(isActive(link.href))} aria-current={isActive(link.href) ? "page" : undefined}>
                  {t(`site.nav.${link.key}`)}
                  {link.key === "learningBox" && <ArfaPill />}
                  {isActive(link.href) && <span aria-hidden className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-[#E8731C]" />}
                </Link>
              ))}
              <div className="relative" ref={resRef}>
                <button
                  type="button"
                  onClick={() => setResOpen((v) => !v)}
                  aria-expanded={resOpen}
                  aria-controls="nav-resources"
                  className={cn(linkCls(resActive), "inline-flex items-center gap-1")}
                  data-testid="nav-resources"
                >
                  {t("site.nav.toolsMenu")}
                  <ChevronDown size={14} aria-hidden className={cn("transition-transform", resOpen && "rotate-180")} />
                  {resActive && <span aria-hidden className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-[#E8731C]" />}
                </button>
                {resOpen && (
                  <div id="nav-resources" className="absolute left-1/2 top-full z-50 mt-2 w-[22rem] -translate-x-1/2 rounded-2xl border border-[#E7E2DA] bg-white p-2 shadow-[0_24px_48px_-20px_rgba(11,23,38,0.35)]">
                    {menuTools.map((l) => (
                      <Link
                        key={l.key}
                        href={l.href}
                        onClick={() => setResOpen(false)}
                        data-testid={`nav-tool-${l.key}`}
                        className={cn(
                          "group flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors",
                          l.featured ? "mb-1 border border-[#DCE6F5] bg-[#F3F7FD] py-3 hover:bg-[#EAF1FB]" : "hover:bg-[#F6F3EE]",
                        )}
                      >
                        <span className={cn("mt-0.5 flex shrink-0 items-center justify-center rounded-lg", l.featured ? "h-9 w-9" : "h-8 w-8")} style={{ backgroundColor: l.featured ? l.color : `${l.color}14` }}>
                          <l.icon size={l.featured ? 18 : 16} style={{ color: l.featured ? "#fff" : l.color }} aria-hidden />
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 font-dm text-[14px] font-semibold text-[#0B1726]">
                            {t(`site.nav.tool.${l.key}`)}
                            {l.featured && <span className="rounded-full bg-[#E8731C] px-1.5 py-px font-dm text-[10px] font-bold uppercase tracking-wide text-white">{t("site.nav.new")}</span>}
                          </span>
                          <span className="mt-0.5 block font-dm text-[12.5px] leading-snug text-[#5A6A7E]">{t(`site.nav.tool.${l.key}Desc`)}</span>
                        </span>
                      </Link>
                    ))}
                    <Link href="/tools" onClick={() => setResOpen(false)} data-testid="nav-tools-all" className="mx-1 mt-1 flex items-center justify-between rounded-xl bg-[#FFF6EE] px-3 py-2.5 font-dm text-[13.5px] font-semibold text-[#B8500A] transition-colors hover:bg-[#FDEBDC]">
                      {t("site.nav.toolsAll")}
                      <ArrowRight size={15} aria-hidden />
                    </Link>
                    <div className="mt-2 flex items-center gap-1 border-t border-[#EFEAE2] px-3 pb-1 pt-2.5 font-dm text-[12.5px] text-[#5A6A7E]">
                      <span>{t("site.nav.toolsMore")}:</span>
                      {resourceLinks.slice(1).map((l, i) => (
                        <span key={l.key} className="inline-flex items-center gap-1">
                          {i > 0 && <span aria-hidden>·</span>}
                          <Link href={l.href} onClick={() => setResOpen(false)} className="font-semibold text-[#0B1726] hover:underline">{t(`site.nav.${l.key}`)}</Link>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {mainLinks.slice(3).map((link) => (
                <Link key={link.key} href={link.href} className={linkCls(isActive(link.href))} aria-current={isActive(link.href) ? "page" : undefined}>
                  {t(`site.nav.${link.key}`)}
                  {isActive(link.href) && <span aria-hidden className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-[#E8731C]" />}
                </Link>
              ))}
            </nav>

            <div className="hidden flex-shrink-0 items-center gap-3 xl:flex">
              <button
                type="button"
                onClick={openScan}
                aria-haspopup="dialog"
                data-testid="nav-scan"
                data-track="cta-scan-nav"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#E8731C]/35 bg-[#FFF6EE] px-3.5 py-2 font-dm text-[14px] font-semibold text-[#0B1726] transition-colors hover:border-[#E8731C]/60 hover:bg-[#FDEBDC]"
              >
                <LiveDot />
                {t("site.scan.nav")}
              </button>
              <LanguageSwitcher compact />
              <Link href="/book" className="btn-primary whitespace-nowrap !px-4 !py-2.5 text-[14px]" data-track="cta-book-call-nav">
                {t("site.nav.cta")}
              </Link>
            </div>

          </div>
        </div>
      </header>

      {/* Phone menu */}
      <div className={cn("fixed inset-0 z-50 transition-all duration-300 xl:hidden", mobileOpen ? "pointer-events-auto visible" : "pointer-events-none invisible")}>
        <div className={cn("absolute inset-0 bg-[#0B1726]/40 backdrop-blur-sm transition-opacity duration-300", mobileOpen ? "opacity-100" : "opacity-0")} onClick={() => setMobileOpen(false)} />
        <div
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label={t("site.nav.main")}
          className={cn("absolute bottom-0 right-0 top-0 flex w-[19rem] flex-col bg-[#FBFAF7] shadow-2xl transition-transform duration-300 ease-out", mobileOpen ? "translate-x-0" : "translate-x-full")}
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#E7E2DA] p-4">
            {/* The language picker sits at the top so it is reachable without scrolling. */}
            <LanguageSwitcher />
            <button onClick={() => setMobileOpen(false)} aria-label={t("site.nav.closeMenu")} className="rounded-full p-2 transition-colors hover:bg-[#F1ECE4]">
              <X size={20} className="text-[#0B1726]" />
            </button>
          </div>

          <nav aria-label={t("site.nav.main")} className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
            {/* The scan, first and unmissable */}
            <button
              type="button"
              data-testid="drawer-scan"
              data-track="cta-scan-drawer"
              onClick={() => {
                setMobileOpen(false);
                openScan();
              }}
              className="mb-2 flex items-center gap-3 rounded-2xl bg-[#0B1726] px-4 py-3.5 text-left text-white shadow-[0_12px_30px_-18px_rgba(11,23,38,0.8)]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#F9A96B]">
                <Radar size={18} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-dm text-[15px] font-semibold">{t("site.scan.nav")}</span>
                <span className="block font-dm text-[12.5px] text-white/65">{t("site.scan.drawerSub")}</span>
              </span>
              <ArrowRight size={16} aria-hidden className="text-[#F9A96B]" />
            </button>
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              data-testid="drawer-home"
              className={cn("flex items-center rounded-xl px-3 py-3 font-dm text-[15px] font-medium transition-colors", pathname === "/" ? "bg-white font-semibold text-[#0B1726] shadow-sm" : "text-[#3A4A5C] hover:bg-white")}
            >
              {t("site.tabs.home")}
            </Link>
            {drawerLinks.map((link) => (
              <Link
                key={link.key}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center rounded-xl px-3 py-3 font-dm text-[15px] font-medium transition-colors",
                  isActive(link.href) ? "bg-white font-semibold text-[#0B1726] shadow-sm" : "text-[#3A4A5C] hover:bg-white",
                )}
              >
                {t(`site.nav.${link.key}`)}
                {link.key === "learningBox" && <ArfaPill />}
              </Link>
            ))}
          </nav>

          <div className="flex flex-col gap-2.5 border-t border-[#E7E2DA] p-4">
            {/* Phones have no floating chat button: Tibo opens from here. */}
            <button
              type="button"
              data-testid="drawer-tibo"
              onClick={() => {
                setMobileOpen(false);
                window.dispatchEvent(new CustomEvent("tibo:open"));
              }}
              className="flex items-center justify-center gap-2 rounded-full border border-[#D9D2C6] bg-white px-4 py-2.5 font-dm text-sm font-semibold text-[#0B1726] transition-colors hover:bg-[#F6F3EE]"
            >
              <span className="relative">
                <MessageCircle size={18} aria-hidden />
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-green-500" aria-hidden />
              </span>
              {t("site.tabs.openTibo")}
            </button>
            <Link data-track="cta-book-call-nav-mobile" href="/book" onClick={() => setMobileOpen(false)} className="btn-primary justify-center">
              {t("site.nav.ctaMobile")} <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      </div>
      <ScanDialog />
    </>
  );
}
