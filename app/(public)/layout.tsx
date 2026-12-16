import Nav from "@/components/public/Nav";
import SkipLink from "@/components/a11y/SkipLink";
import Footer from "@/components/public/Footer";
import UtmCapture from "@/components/public/UtmCapture";
import EchelonFloatClient from "@/components/public/EchelonFloatClient";
import HolidaySnow from "@/components/public/HolidaySnow";

// Google Analytics 4 on the public website only (never in ARFA's member area,
// where young learners are). TIBLOGICS' property by default; the Secret
// GA_MEASUREMENT_ID overrides it, "off" disables it (see next.config.js, which
// also opens the CSP for it). Advertising storage stays off.
const GA_RAW = process.env.GA_MEASUREMENT_ID ?? "G-WTKHY2037L";
const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(GA_RAW) ? GA_RAW : null;

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <UtmCapture />
      <SkipLink />
      <Nav />
      {GA_ID && (
        <>
          <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
          <script
            // Static string built from a validated id (G- plus letters and digits).
            dangerouslySetInnerHTML={{
              // Private-link pages (reports, kits, manage and sponsor links) never
              // reach Google: GA is switched off (ga-disable flag) whenever the
              // address holds a private token, checked on load and on every
              // in-app navigation before GA records it.
              __html: `(function(){var T=/\\/(security-report|sponsor|report|r|m|k|parent|monitor|blueprint|scholarship|join-team|play|receptionist)\\/[A-Za-z0-9_.~-]{12,}/;function c(){window['ga-disable-${GA_ID}']=T.test(location.pathname);}c();['pushState','replaceState'].forEach(function(f){var o=history[f];history[f]=function(){var r=o.apply(this,arguments);c();return r;};});addEventListener('popstate',c);})();window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});gtag('js',new Date());gtag('config','${GA_ID}',{anonymize_ip:true});`,
            }}
          />
        </>
      )}
      <main id="main-content" tabIndex={-1} className="min-h-screen pt-[var(--promo-bar,0px)] focus:outline-none">{children}</main>
      <Footer />
      <EchelonFloatClient />
      <HolidaySnow />
    </>
  );
}
