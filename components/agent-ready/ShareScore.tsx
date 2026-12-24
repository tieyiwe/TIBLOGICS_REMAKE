"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, Facebook, Image as ImageIcon, Linkedin, Loader2, Mail, MessageCircle, Share2, PartyPopper, Rocket } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { shareLinks } from "@/lib/learn/skill-badges/share";

// "Share your score" on a report scoring 80 or more: a card made for social
// media (only the site and the score, never the report), the usual networks,
// the image to post, and on phones the system share sheet. Every card
// invites the people who see it to test their own site.

const XLogo = (p: { "aria-hidden"?: boolean }) => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" {...p}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);
const icon = (I: typeof Linkedin) => (p: { "aria-hidden"?: boolean }) => <I size={16} {...p} />;
const NETWORKS = [
  { key: "linkedin", bg: "#0A66C2", Icon: icon(Linkedin) },
  { key: "x", bg: "#0F1419", Icon: XLogo },
  { key: "facebook", bg: "#1877F2", Icon: icon(Facebook) },
  { key: "whatsapp", bg: "#1DA851", Icon: icon(MessageCircle) },
] as const;

interface Share {
  url: string;
  image: string;
  square: string;
  post: string;
  title: string;
}

export default function ShareScore({ token, score, host }: { token: string; score: number; host: string }) {
  const t = useT();
  const perfect = score >= 100;
  const [share, setShare] = useState<Share | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);

  useEffect(() => {
    setCanNative(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    let live = true;
    setShare(null);
    setFailed(false);
    fetch(`/api/tools/agent-ready/${token}/share`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
      .then(async (r) => (r.ok ? ((await r.json()) as Share) : Promise.reject(new Error(String(r.status)))))
      .then((s) => live && setShare(s))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [token, score]);

  const k = perfect ? "perfect" : "almost";
  const links = share ? shareLinks(share.url, share.post) : null;
  const pill =
    "inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D2DCE8] bg-white px-3 py-2 font-dm text-[13.5px] font-semibold text-[#0D1B2A] transition hover:border-[#1B3A6B] hover:bg-[#F4F7FB]";

  async function copy() {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(share.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  }
  async function native() {
    if (!share) return;
    try {
      await navigator.share({ title: share.title, text: share.post, url: share.url });
    } catch {
      /* closed */
    }
  }

  return (
    <section
      className={`overflow-hidden rounded-2xl border bg-white ${perfect ? "border-[#1E9E6A]/40" : "border-[#FBBF24]/60"}`}
      data-testid="agent-share"
      data-score={score}
    >
      <div className={`flex items-start gap-3 p-5 sm:p-6 ${perfect ? "bg-gradient-to-r from-[#E8F6EF] to-white" : "bg-gradient-to-r from-[#FFF8E6] to-white"}`}>
        <span className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${perfect ? "bg-[#1E9E6A]" : "bg-[#F59E0B]"} text-white`} aria-hidden>
          {perfect ? <PartyPopper size={20} /> : <Rocket size={20} />}
        </span>
        <div className="min-w-0">
          <h2 className="font-syne text-xl font-bold leading-snug text-[#0D1B2A] sm:text-2xl">{t(`tools.agent.share.${k}.section`)}</h2>
          <p className="mt-1 font-dm text-sm text-[#3A4A5C]">{t(`tools.agent.share.${k}.sectionBody`, { score })}</p>
        </div>
      </div>

      <div className="grid gap-5 p-5 pt-0 sm:p-6 sm:pt-0 lg:grid-cols-[1.25fr_1fr] lg:items-center">
        <div className="relative aspect-[1200/630] w-full overflow-hidden rounded-xl bg-[#0D1B2A]">
          {share ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={share.image} alt={t("tools.agent.share.previewAlt", { host })} className="h-full w-full object-cover" data-testid="agent-share-preview" />
          ) : (
            <div className="flex h-full items-center justify-center gap-2 font-dm text-sm text-white/70">
              {failed ? t("tools.agent.share.failed") : (<><Loader2 size={16} className="animate-spin" aria-hidden /> {t("tools.agent.share.preparing")}</>)}
            </div>
          )}
        </div>

        <div className="space-y-3">
          {canNative && (
            <button type="button" onClick={native} disabled={!share} data-track="agent-share-native" className="btn-primary w-full justify-center rounded-xl px-5 py-3 disabled:opacity-60" data-testid="agent-share-native">
              <Share2 size={16} aria-hidden /> {t("tools.agent.share.native")}
            </button>
          )}
          <div className="grid grid-cols-2 gap-2" role="group" aria-label={t(`tools.agent.share.${k}.section`)}>
            {NETWORKS.map((n) => (
              <a
                key={n.key}
                className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-center font-dm text-[13.5px] font-bold leading-tight text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${share ? "" : "pointer-events-none opacity-50"}`}
                style={{ background: n.bg }}
                href={links?.[n.key] ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                data-track={`agent-share-${n.key}`}
                data-testid={`agent-share-${n.key}`}
              >
                <n.Icon aria-hidden /> {t(`tools.agent.share.${n.key}`)}
              </a>
            ))}
            <a className={`${pill} ${share ? "" : "pointer-events-none opacity-50"}`} href={links?.email ?? "#"} data-track="agent-share-email">
              <Mail size={15} aria-hidden /> {t("tools.agent.share.email")}
            </a>
            <button type="button" className={pill} onClick={copy} disabled={!share} data-track="agent-share-copy" data-testid="agent-share-copy">
              {copied ? <Check size={15} className="text-[#1E9E6A]" aria-hidden /> : <Copy size={15} aria-hidden />} {copied ? t("tools.agent.share.copied") : t("tools.agent.share.copy")}
            </button>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
            <a className={`inline-flex items-center gap-1.5 font-dm text-sm font-semibold text-[#2251A3] hover:underline ${share ? "" : "pointer-events-none opacity-50"}`} href={share ? `${share.image}?download=1` : "#"} data-track="agent-share-download" data-testid="agent-share-download">
              <Download size={14} aria-hidden /> {t("tools.agent.share.download")}
            </a>
            <a className={`inline-flex items-center gap-1.5 font-dm text-sm font-semibold text-[#2251A3] hover:underline ${share ? "" : "pointer-events-none opacity-50"}`} href={share ? `${share.square}&download=1` : "#"} data-track="agent-share-download-square" data-testid="agent-share-square">
              <ImageIcon size={14} aria-hidden /> {t("tools.agent.share.downloadSquare")}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
