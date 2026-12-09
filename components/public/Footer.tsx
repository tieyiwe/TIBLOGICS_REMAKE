import { ArrowRight, Linkedin, Mail, MessageCircle, Phone, Twitter } from "lucide-react";
import { ORG } from "@/lib/seo/site";
import Link from "next/link";
import { Wordmark } from "./Nav";
import { getT } from "@/lib/i18n/server";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import FooterNewsletter from "./FooterNewsletter";

// Dictionary keys under site.footer.svc.*
const services = ["ai", "automation", "strategy", "web", "security", "data", "mobile", "training"];

// Only products with a real destination are links; the rest are plain names
// (dead "#" links read as an unfinished site).
const products: Array<{ label: string; href?: string }> = [
  { label: "AI Academy", href: "/learning-box" },
  { label: "Tilo Vision Scholarship", href: "/tilo-vision-scholarship" },
  { label: "AGR Score", href: "/agr" },
  { label: "Tibintel", href: "https://tibintel.com" },
  { label: "InStory School" },
  { label: "CareFlow AI" },
  { label: "ShipFrica" },
  { label: "RoofGuard" },
];

// Dictionary keys under site.footer.*
const company = [
  { key: "about", href: "/about" },
  { key: "services", href: "/services" },
  { key: "events", href: "/events" },
  { key: "tools", href: "/tools" },
  { key: "book", href: "/book" },
  { key: "contact", href: "/contact" },
];

// Optional contact channels (Replit Secrets): CONTACT_PHONE, e.g.
// "+1 202 555 0147", and WHATSAPP_NUMBER (digits with country code). Each
// shows only when set.
const phone = process.env.CONTACT_PHONE?.trim() || null;
const whatsapp = process.env.WHATSAPP_NUMBER?.replace(/\D/g, "") || null;
const social = [
  ...ORG.sameAs.filter((u) => /linkedin\.com/.test(u)).map((href) => ({ href, label: "LinkedIn", Icon: Linkedin })),
  ...ORG.sameAs.filter((u) => /(?:twitter|x)\.com/.test(u)).map((href) => ({ href, label: "X (Twitter)", Icon: Twitter })),
];

export default async function Footer() {
  const t = await getT();
  const link = "text-[#A9B6C6] hover:text-white text-[14px] font-dm transition-colors";
  const heading = "mb-4 font-dm text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E8731C]";
  return (
    <footer className="relative overflow-hidden bg-[#0B1726] text-white pb-[calc(2rem+env(safe-area-inset-bottom))] sm:pb-10">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(40% 60% at 85% 0%, rgba(232,115,28,0.10), transparent 70%), radial-gradient(35% 50% at 0% 100%, rgba(34,81,163,0.18), transparent 70%)" }} />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Closing call to action */}
        <div className="flex flex-col gap-6 border-b border-white/10 py-14 sm:py-16 lg:flex-row lg:items-end lg:justify-between" data-testid="footer-cta">
          <div className="max-w-2xl">
            <p className="font-dm text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E8731C]">{t("site.footer.ctaKicker")}</p>
            <p className="mt-3 font-syne text-3xl font-semibold leading-tight tracking-tight sm:text-[2.6rem]">{t("site.footer.ctaTitle")}</p>
            <p className="mt-3 max-w-xl font-dm text-[15px] leading-relaxed text-[#A9B6C6]">{t("site.footer.ctaBody")}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/book" className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 font-dm text-[15px] font-semibold text-[#0B1726] transition-colors hover:bg-[#F6F1EA]" data-track="cta-book-call-footer">
              {t("site.footer.ctaBook")} <ArrowRight size={16} aria-hidden />
            </Link>
            <a href="mailto:info@tiblogics.com" className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3 font-dm text-[15px] font-semibold text-white transition-colors hover:border-white/50">
              <Mail size={16} aria-hidden /> info@tiblogics.com
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-14 md:grid-cols-4 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          {/* Brand */}
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <Link href="/" aria-label={t("site.nav.home")} className="inline-flex">
              <Wordmark dark />
            </Link>
            <p className="mt-4 max-w-xs font-dm text-[14px] leading-relaxed text-[#A9B6C6]">{t("site.footer.tagline")}</p>
            {(phone || whatsapp) && (
              <div className="mt-4 flex flex-col gap-2">
                {phone && (
                  <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-2 font-dm text-[14px] text-[#D9E0EA] transition-colors hover:text-white">
                    <Phone size={14} aria-hidden="true" /> {phone}
                  </a>
                )}
                {whatsapp && (
                  <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-dm text-[14px] text-[#D9E0EA] transition-colors hover:text-white">
                    <MessageCircle size={14} aria-hidden="true" /> WhatsApp
                  </a>
                )}
              </div>
            )}
            {social.length > 0 && (
              <ul className="mt-5 flex items-center gap-2" aria-label="TIBLOGICS on social media">
                {social.map(({ href, label, Icon }) => (
                  <li key={href}>
                    <a href={href} target="_blank" rel="noopener noreferrer me" aria-label={label} title={label} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white transition-colors hover:border-[#E8731C] hover:text-[#E8731C]">
                      <Icon size={15} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 max-w-xs">
              <FooterNewsletter />
            </div>
          </div>

          <div>
            <h2 className={heading}>{t("site.footer.services")}</h2>
            <ul className="space-y-2.5">
              <li><Link href="/ai-visibility" className={link}>{t("vis.kicker")}</Link></li>
              {services.map((s) => (
                <li key={s}><Link href="/services" className={link}>{t(`site.footer.svc.${s}`)}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={heading}>{t("site.footer.products")}</h2>
            <ul className="space-y-2.5">
              {products.map((p) => (
                <li key={p.label}>
                  {p.href ? (
                    <Link href={p.href} className={link}>
                      {p.href === "/learning-box" ? (
                        <>
                          {t("site.nav.learningBox")}
                          <span className="ml-1.5 inline-block rounded-full border border-white/15 px-1.5 py-px align-middle text-[9.5px] font-black leading-tight tracking-tight text-white" title="ARFA: AI Readiness For All">
                            AR<span className="text-[#E8731C]">FA</span>
                          </span>
                        </>
                      ) : p.href === "/agr" ? (
                        <>
                          AGR Score
                          <span className="ml-1.5 inline-block rounded-full bg-[#E8731C]/15 px-1.5 py-px align-middle text-[10px] font-bold leading-tight text-[#F4A261]">{t("site.footer.free")}</span>
                        </>
                      ) : (
                        p.label
                      )}
                    </Link>
                  ) : (
                    <span className="font-dm text-[14px] text-[#7E8DA0]">{p.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={heading}>{t("site.footer.company")}</h2>
            <ul className="space-y-2.5">
              {company.map((c) => (
                <li key={c.key}><Link href={c.href} className={link}>{t(`site.footer.${c.key}`)}</Link></li>
              ))}
              <li><Link href="/ai-times" className={link}>{t("site.nav.aiTimes")}</Link></li>
              <li><Link href="/store" className={link}>{t("site.nav.store")}</Link></li>
            </ul>
            <div className="mt-6">
              <LanguageSwitcher tone="dark" />
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row">
          <p className="text-center font-dm text-xs text-[#7E8DA0] sm:text-left">{t("site.footer.rights", { year: new Date().getFullYear() })}</p>
          <nav aria-label={t("site.footer.legal")} className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {[
              ["/privacy", t("site.footer.privacy")],
              ["/terms", t("site.footer.terms")],
              ["/privacy/agr", t("site.footer.agrPrivacy")],
              ["/terms/agr", t("site.footer.agrTerms")],
              ["/support/agr", t("site.footer.agrSupport")],
              ["/accessibility", t("a11y.page.footerLink")],
            ].map(([href, label]) => (
              <Link key={href} href={href} className="font-dm text-xs text-[#7E8DA0] transition-colors hover:text-white">{label}</Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
