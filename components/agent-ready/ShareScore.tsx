"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, Image as ImageIcon, Loader2, Mail, Share2, PartyPopper, Rocket } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { shareLinks } from "@/lib/learn/skill-badges/share";

// "Share your score" on a report scoring 80 or more: a card made for social
// media (only the site and the score, never the report), the usual networks,
// the image to post, and on phones the system share sheet. Every card
// invites the people who see it to test their own site.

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
    "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D2DCE8] bg-white px-3.5 py-2.5 font-dm text-sm font-semibold text-[#0D1B2A] transition hover:border-[#1B3A6B] hover:bg-[#F4F7FB]";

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
          <h2 className="font-syne text-xl font-bold text-[#0D1B2A]">{t(`tools.agent.share.${k}.section`)}</h2>
          <p className="mt-1 font-dm text-sm text-[#3A4A5C]">{t(`tools.agent.share.${k}.sectionBody`)}</p>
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
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t(`tools.agent.share.${k}.section`)}>
            <a className={`${pill} ${share ? "" : "pointer-events-none opacity-50"}`} href={links?.linkedin ?? "#"} target="_blank" rel="noopener noreferrer" data-track="agent-share-linkedin" data-testid="agent-share-linkedin">
              {t("tools.agent.share.linkedin")}
            </a>
            <a className={`${pill} ${share ? "" : "pointer-events-none opacity-50"}`} href={links?.x ?? "#"} target="_blank" rel="noopener noreferrer" data-track="agent-share-x" data-testid="agent-share-x">
              {t("tools.agent.share.x")}
            </a>
            <a className={`${pill} ${share ? "" : "pointer-events-none opacity-50"}`} href={links?.facebook ?? "#"} target="_blank" rel="noopener noreferrer" data-track="agent-share-facebook" data-testid="agent-share-facebook">
              {t("tools.agent.share.facebook")}
            </a>
            <a className={`${pill} ${share ? "" : "pointer-events-none opacity-50"}`} href={links?.whatsapp ?? "#"} target="_blank" rel="noopener noreferrer" data-track="agent-share-whatsapp" data-testid="agent-share-whatsapp">
              {t("tools.agent.share.whatsapp")}
            </a>
            <a className={`${pill} ${share ? "" : "pointer-events-none opacity-50"}`} href={links?.email ?? "#"} data-track="agent-share-email">
              <Mail size={14} aria-hidden /> {t("tools.agent.share.email")}
            </a>
            <button type="button" className={pill} onClick={copy} disabled={!share} data-track="agent-share-copy" data-testid="agent-share-copy">
              {copied ? <Check size={14} className="text-[#1E9E6A]" aria-hidden /> : <Copy size={14} aria-hidden />} {copied ? t("tools.agent.share.copied") : t("tools.agent.share.copy")}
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
