import type { Metadata, Viewport } from "next";
import ReadingPrefsApplier from "@/components/a11y/ReadingPrefsApplier";
import { READING_PREFS_BOOT } from "@/lib/a11y/reading-prefs";
import { atkinson, openDyslexic } from "@/lib/a11y/fonts";
import UtmCapture from "@/components/public/UtmCapture";
import ClientMessages from "@/components/i18n/ClientMessages";
import HelpWidget from "@/components/learn/support/HelpWidget";
import { cardUrl } from "@/lib/seo/og-card";

// The academy's own card (distinct from the Learning Box banner); sign-in and sign-up have their own.
const ACADEMY_CARD = {
  url: cardUrl({ title: "Your ARFA learning space", description: "Tracks, hands-on labs, quizzes and certificates from ARFA, the TIBLOGICS AI Academy.", kicker: "ARFA · AI Academy", brand: "arfa" }),
  width: 1200,
  height: 630,
};

export const metadata: Metadata = {
  title: { absolute: "ARFA · TIBLOGICS AI Academy", template: "%s · ARFA AI Academy" },
  robots: { index: false, follow: false },
  // Installed app: the ARFA manifest is linked only here, so installing from
  // the browser installs the academy, not the whole site (app/arfa.webmanifest).
  // iOS reads appleWebApp instead of the manifest.
  manifest: "/arfa.webmanifest",
  appleWebApp: { capable: true, title: "ARFA", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: "/pwa/apple-touch-icon.png" },
  // Shared links into the academy (sign-in, sign-up, a lesson) show the ARFA banner, not the main site's.
  openGraph: { siteName: "TIBLOGICS", type: "website", title: "ARFA · TIBLOGICS AI Academy", images: [ACADEMY_CARD] },
  twitter: { card: "summary_large_image", images: [ACADEMY_CARD.url] },
};

export const viewport: Viewport = { themeColor: "#1B3A6B" };

// Chrome, Edge and Samsung Internet can fire "beforeinstallprompt" before
// React hydrates. Keep it from the first moment for our install buttons
// (lib/learn/pwa/platform.ts reads window.__tibInstallPrompt).
const INSTALL_PROMPT_BOOT =
  'addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__tibInstallPrompt=e;dispatchEvent(new Event("tib-install-ready"))});';

// Bare shell. The member area supplies its own chrome in (member)/layout.tsx;
// the auth pages (login/signup) are full-bleed and need no nav.
// Reading preferences (components/a11y/ReadingPrefsPanel): the inline script
// stamps the learner's saved choices on <html> before the first paint, the
// style names the self-hosted reading fonts, and the applier removes the
// choices again when the learner leaves /learn.
export default function LearnRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: READING_PREFS_BOOT }} />
      <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_BOOT }} />
      <style>{`:root{--rp-font-atkinson:${atkinson.style.fontFamily};--rp-font-dyslexic:${openDyslexic.style.fontFamily}}`}</style>
      <span hidden className={`${atkinson.className} ${openDyslexic.className}`} />
      <ReadingPrefsApplier />
      <UtmCapture />
      <ClientMessages area={["learn", "member"]}>
        {/* The ARFA palette (globals.css .arfa-theme); "contents" adds no box. */}
        <div className="arfa-theme contents">{children}</div>
        {/* "Need help?" on every learner page, signed in or not (components/learn/support). */}
        <HelpWidget />
      </ClientMessages>
    </>
  );
}
