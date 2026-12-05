"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Mail, Save, Trash2 } from "lucide-react";
import { Badge, Button, Segmented, Tabs, useToast } from "@/components/admin/ui";
import type { KitAd, KitContent, KitEmail } from "@/lib/growth/content/kit-types";
import { adWhere, checkText, claimContext, emailWhere } from "@/lib/growth/content/claims";
import {
  CharRing, EmailPreview, GoogleAdPreview, LandingPreview, LinkedInAdPreview, MetaAdPreview, VideoPreview,
} from "../../_components/previews";
import { Card, input, label } from "../../_components/ui";
import { AiActions, Suggestions, type Suggestion } from "./AiActions";

const lines = (a: string[]) => a.join("\n");
const unlines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

type Tab = "overview" | "emails" | "ads" | "video" | "landing";
const TAB_KEYS: Tab[] = ["overview", "emails", "ads", "video", "landing"];

function Area({ id, value, onChange, rows = 3, ...rest }: { id: string; value: string; onChange: (v: string) => void; rows?: number; "aria-label"?: string }) {
  return <textarea id={id} rows={rows} className={input} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />;
}

function Warnings({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1" data-testid="inline-warnings">
      {items.map((w, i) => (
        <li key={i} className="flex gap-1.5 rounded-md bg-[var(--a-warn-bg)] px-2 py-1 font-dm text-[12px] text-[var(--a-warn)]">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden />
          {w.replace(/^[^:]+:\s*/, "")}
        </li>
      ))}
    </ul>
  );
}

export default function KitEditor({
  kit, facts, site, rules,
}: {
  kit: { id: string; slug: string; productUrl: string | null; language: string; content: KitContent; warnings: string[] };
  facts: string[];
  site: string;
  rules: { proofPoints: string[]; bannedClaims: string[] };
}) {
  const router = useRouter();
  const toast = useToast();
  const [c, setC] = useState<KitContent>(kit.content);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [emailSel, setEmailSel] = useState(0);
  const [sugg, setSugg] = useState<Record<string, Suggestion<unknown>>>({});

  // Tab in the URL hash, so a reload or a shared link lands on the same tab.
  useEffect(() => {
    const h = window.location.hash.slice(1) as Tab;
    if (TAB_KEYS.includes(h)) setTab(h);
  }, []);
  const go = (t: string) => {
    setTab(t as Tab);
    try { history.replaceState(null, "", `#${t}`); } catch { /* ignore */ }
  };

  // Leaving with unsaved edits asks first.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const ctx = useMemo(() => claimContext(facts, rules), [facts, rules]);

  const warn = useMemo(() => {
    const emails = c.emails.map((e, i) => checkText(emailWhere(i), [e.subject, e.preview, e.body].join(" "), ctx));
    const ads = c.ads.map((a, i) => checkText(adWhere(i, a.network), [a.headline, a.primaryText, a.description].join(" "), ctx));
    const hero = checkText("Hero", [c.hero.headline, c.hero.subheadline, ...c.hero.bullets].join(" "), ctx);
    const video = checkText("Video script", [c.video.hook, c.video.script, ...c.video.onScreenText].join(" "), ctx);
    const overview = [
      ...checkText("Positioning", c.positioning, ctx),
      ...c.pains.flatMap((p, i) => checkText(`Pain ${i + 1}`, p, ctx)),
      ...c.benefits.flatMap((p, i) => checkText(`Benefit ${i + 1}`, p, ctx)),
    ];
    return { emails, ads, hero, video, overview, total: [...emails.flat(), ...ads.flat(), ...hero, ...video, ...overview] };
  }, [c, ctx]);

  const edit = (patch: Partial<KitContent>) => { setC((x) => ({ ...x, ...patch })); setDirty(true); };
  const setEmail = (i: number, patch: Partial<KitEmail>) => edit({ emails: c.emails.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
  const setAd = (i: number, patch: Partial<KitAd>) => edit({ ads: c.ads.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const putSugg = (key: string, s: Suggestion<unknown> | null) => setSugg((x) => { const n = { ...x }; if (s) n[key] = s; else delete n[key]; return n; });

  async function call(name: string, url: string, init: RequestInit) {
    setBusy(name);
    try {
      const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Failed (${res.status})`);
      return j;
    } catch (e) {
      toast.error("Something went wrong", e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function save(quiet = false) {
    const j = await call("save", `/api/admin/growth/kits/${kit.id}`, { method: "PATCH", body: JSON.stringify({ content: c }) });
    if (j) {
      setC(j.kit.content);
      setDirty(false);
      if (!quiet) toast.success("Kit saved", `${(j.kit.warnings ?? []).length} claim check${(j.kit.warnings ?? []).length === 1 ? "" : "s"} to review.`);
    }
    return !!j;
  }

  async function newsletter() {
    if (dirty && !(await save(true))) return;
    const j = await call("newsletter", `/api/admin/growth/kits/${kit.id}/newsletter`, { method: "POST" });
    if (j) {
      setC((x) => ({ ...x, newsletterCampaignIds: j.campaignIds }));
      toast.success(j.created ? `${j.created} draft campaigns created` : "The draft campaigns already exist", "Review and send them from Newsletter.");
    }
  }

  async function remove() {
    if (!confirm("Delete this kit? Tracked links and their history stay.")) return;
    const j = await call("delete", `/api/admin/growth/kits/${kit.id}`, { method: "DELETE" });
    if (j) {
      toast.success("Kit deleted");
      router.push("/admin_pro/growth/content");
    }
  }

  const productLink = kit.productUrl ? (kit.productUrl.startsWith("/") ? `${site}${kit.productUrl}` : kit.productUrl) : null;

  const tabs = [
    { id: "overview", label: "Overview", count: warn.overview.length || null },
    { id: "emails", label: "Emails", count: c.emails.length },
    { id: "ads", label: "Ads", count: c.ads.length },
    { id: "video", label: "Video" },
    { id: "landing", label: "Landing" },
  ];

  return (
    <div className="space-y-4">
      {/* Action bar */}
      <div className="sticky top-0 z-20 -mx-4 border-b border-[var(--a-border)] bg-[var(--a-bg)]/95 px-4 pt-2 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2 pb-2">
          <Button variant={dirty ? "primary" : "secondary"} icon={Save} loading={busy === "save"} disabled={!dirty} onClick={() => save()} data-testid="kit-save">
            {dirty ? "Save changes" : "Saved"}
          </Button>
          <Button icon={Mail} loading={busy === "newsletter"} disabled={!!busy && busy !== "newsletter"} onClick={newsletter}>
            {c.newsletterCampaignIds?.length ? "Newsletter drafts created" : "Create newsletter drafts"}
          </Button>
          {c.newsletterCampaignIds?.length ? <Link className="font-dm text-[13px] text-[var(--a-blue)] underline" href="/admin_pro/newsletter">Open Newsletter</Link> : null}
          <span className="ml-auto flex items-center gap-2">
            {warn.total.length > 0 ? (
              <Badge tone="warn" dot>{warn.total.length} claim check{warn.total.length === 1 ? "" : "s"}</Badge>
            ) : (
              <Badge tone="success" dot>Claims OK</Badge>
            )}
            <Button variant="ghost" icon={Trash2} className="text-[var(--a-danger)]" loading={busy === "delete"} onClick={remove} aria-label="Delete kit">
              <span className="hidden sm:inline">Delete</span>
            </Button>
          </span>
        </div>
        <Tabs items={tabs} active={tab} onChange={go} ariaLabel="Kit sections" />
      </div>

      {/* ── Overview ───────────────────────────────────────────── */}
      {tab === "overview" && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-4">
            <Card title="Positioning">
              <Area id="positioning" aria-label="Positioning one-liner" rows={2} value={c.positioning} onChange={(v) => edit({ positioning: v })} />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div><label className={label} htmlFor="pains">Audience pains (one per line)</label><Area id="pains" rows={5} value={lines(c.pains)} onChange={(v) => edit({ pains: unlines(v) })} /></div>
                <div><label className={label} htmlFor="benefits">Benefits (one per line)</label><Area id="benefits" rows={5} value={lines(c.benefits)} onChange={(v) => edit({ benefits: unlines(v) })} /></div>
              </div>
              <div className="mt-3"><Warnings items={warn.overview} /></div>
            </Card>
            {c.calendar.length > 0 && (
              <Card title="2-week email plan" subtitle="Suggested day for each launch email. Create newsletter drafts, then schedule each one from Newsletter.">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] font-dm text-[13px]">
                    <thead><tr className="text-left text-[11px] uppercase tracking-[.06em] text-[var(--a-ink-3)]"><th className="py-1 pr-2">Day</th><th className="py-1 pr-2">Email</th><th className="py-1">Note</th></tr></thead>
                    <tbody>
                      {c.calendar.map((e, i) => (
                        <tr key={i} className="border-t border-[var(--a-border)] align-top">
                          <td className="w-20 py-1.5 pr-2">
                            <input aria-label={`Plan entry ${i + 1} day`} type="number" min={1} max={14} className="w-16 rounded-md border border-[var(--a-border-strong)] px-2 py-1" value={e.day}
                              onChange={(x) => edit({ calendar: c.calendar.map((y, j) => (j === i ? { ...y, day: Math.min(14, Math.max(1, Number(x.target.value) || 1)) } : y)) })} />
                          </td>
                          <td className="py-1.5 pr-2 text-[var(--a-ink-2)]">
                            <button type="button" className="text-left hover:text-[var(--a-blue)] hover:underline" onClick={() => { setEmailSel(e.ref); go("emails"); }}>
                              {`Email ${e.ref + 1}: ${c.emails[e.ref]?.subject ?? "?"}`}
                            </button>
                          </td>
                          <td className="py-1.5 text-[var(--a-ink-3)]">{e.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
          <aside className="space-y-4">
            <Card title={<span className="inline-flex items-center gap-1.5">{warn.total.length ? <AlertTriangle size={15} className="text-[var(--a-warn)]" /> : <CheckCircle2 size={15} className="text-[var(--a-success)]" />} Claim checks</span>} subtitle="Live: numbers not in the product data or proof points, and banned claims.">
              {warn.total.length === 0 ? <p className="font-dm text-[13px] text-[var(--a-success)]">No issues found.</p> : (
                <ul className="max-h-80 space-y-1.5 overflow-y-auto">
                  {warn.total.map((w, i) => <li key={i} className="rounded-md bg-[var(--a-warn-bg)] px-2 py-1 font-dm text-[12px] text-[var(--a-warn)]">{w}</li>)}
                </ul>
              )}
            </Card>
            <Card title="Product data" subtitle="The only product claims allowed.">
              <ul className="list-disc space-y-1 pl-5 font-dm text-[12.5px] text-[var(--a-ink-2)]">{facts.map((f, i) => <li key={i}>{f}</li>)}</ul>
              {productLink && <p className="mt-2 break-all font-dm text-[12px] text-[var(--a-ink-3)]">Links to: {productLink}</p>}
            </Card>
          </aside>
        </div>
      )}

      {/* ── Emails ─────────────────────────────────────────────── */}
      {tab === "emails" && (
        <div className="space-y-3">
          <Segmented ariaLabel="Email" value={String(emailSel)} onChange={(v) => setEmailSel(Number(v))} options={c.emails.map((e, i) => ({ value: String(i), label: `Email ${i + 1}`, count: warn.emails[i]?.length || undefined }))} />
          {c.emails[emailSel] ? (
            <TwoPane
              editor={
                <Card title={`Email ${emailSel + 1}`} subtitle="Create newsletter drafts turns these into draft campaigns with tracked links (utm_medium=email).">
                  <div className="space-y-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div><label className={label} htmlFor={`e-s-${emailSel}`}>Subject</label><input id={`e-s-${emailSel}`} className={input} value={c.emails[emailSel].subject} onChange={(x) => setEmail(emailSel, { subject: x.target.value })} /></div>
                      <div><label className={label} htmlFor={`e-p-${emailSel}`}>Preview text</label><input id={`e-p-${emailSel}`} className={input} value={c.emails[emailSel].preview} onChange={(x) => setEmail(emailSel, { preview: x.target.value })} /></div>
                    </div>
                    <div><label className={label} htmlFor={`e-b-${emailSel}`}>Body</label><Area id={`e-b-${emailSel}`} rows={10} value={c.emails[emailSel].body} onChange={(v) => setEmail(emailSel, { body: v })} /></div>
                    <div className="max-w-xs"><label className={label} htmlFor={`e-c-${emailSel}`}>Button</label><input id={`e-c-${emailSel}`} className={input} value={c.emails[emailSel].cta} onChange={(x) => setEmail(emailSel, { cta: x.target.value })} /></div>
                    <Warnings items={warn.emails[emailSel] ?? []} />
                    <AiActions kitId={kit.id} kind="email" index={emailSel} item={c.emails[emailSel]} language={kit.language} onSuggest={(s) => putSugg(`email:${emailSel}`, s as Suggestion<unknown>)} />
                    {sugg[`email:${emailSel}`] && (
                      <Suggestions<KitEmail>
                        s={sugg[`email:${emailSel}`] as Suggestion<KitEmail>}
                        render={(it) => <div className="font-dm text-[13px] text-[var(--a-ink-2)]"><p className="font-semibold text-[var(--a-ink)]">{it.subject}</p><p className="mt-1 line-clamp-6 whitespace-pre-wrap">{it.body}</p></div>}
                        onReplace={(it) => { setEmail(emailSel, it); putSugg(`email:${emailSel}`, null); }}
                        onDismiss={() => putSugg(`email:${emailSel}`, null)}
                      />
                    )}
                  </div>
                </Card>
              }
              preview={<EmailPreview subject={c.emails[emailSel].subject} preview={c.emails[emailSel].preview} body={c.emails[emailSel].body} cta={c.emails[emailSel].cta} />}
              label="Inbox and email preview"
            />
          ) : <p className="font-dm text-[13px] text-[var(--a-ink-3)]">This kit has no emails.</p>}
        </div>
      )}

      {/* ── Ads ────────────────────────────────────────────────── */}
      {tab === "ads" && (
        <div className="space-y-4">
          {c.ads.map((a, i) => (
            <TwoPane
              key={i}
              editor={
                <Card title={`${a.network === "meta" ? "Meta" : a.network === "google" ? "Google search" : "LinkedIn"} ad`}>
                  <div className="space-y-2.5">
                    {(["headline", "primaryText", "description", "cta"] as const).map((f) => {
                      const lim = AD_LIMITS[a.network][f];
                      return (
                        <div key={f}>
                          <div className="flex items-center justify-between">
                            <label className={label} htmlFor={`ad-${i}-${f}`}>{f === "primaryText" ? (a.network === "google" ? "Headline 2" : "Primary text") : f === "cta" ? "Call to action" : f[0].toUpperCase() + f.slice(1)}</label>
                            {lim ? <CharRing value={a[f].length} max={lim} size={22} /> : null}
                          </div>
                          <Area id={`ad-${i}-${f}`} rows={f === "primaryText" && a.network !== "google" ? 3 : 1} value={a[f]} onChange={(v) => setAd(i, { [f]: v })} />
                        </div>
                      );
                    })}
                    <Warnings items={warn.ads[i] ?? []} />
                    <AiActions kitId={kit.id} kind="ad" index={i} item={a} language={kit.language} onSuggest={(s) => putSugg(`ad:${i}`, s as Suggestion<unknown>)} />
                    {sugg[`ad:${i}`] && (
                      <Suggestions<KitAd>
                        s={sugg[`ad:${i}`] as Suggestion<KitAd>}
                        render={(it) => <div className="font-dm text-[13px] text-[var(--a-ink-2)]"><p className="font-semibold text-[var(--a-ink)]">{it.headline}</p><p className="mt-1">{it.primaryText}</p><p className="mt-1 text-[var(--a-ink-3)]">{it.description}</p></div>}
                        onReplace={(it) => { setAd(i, it); putSugg(`ad:${i}`, null); }}
                        onDismiss={() => putSugg(`ad:${i}`, null)}
                      />
                    )}
                  </div>
                </Card>
              }
              preview={
                a.network === "google" ? <GoogleAdPreview headline={a.headline} headline2={a.primaryText} description={a.description} />
                  : a.network === "meta" ? <MetaAdPreview primaryText={a.primaryText} headline={a.headline} description={a.description} cta={a.cta} />
                    : <LinkedInAdPreview primaryText={a.primaryText} headline={a.headline} cta={a.cta} />
              }
              label={`${a.network} ad preview`}
            />
          ))}
        </div>
      )}

      {/* ── Video ──────────────────────────────────────────────── */}
      {tab === "video" && (
        <TwoPane
          editor={
            <Card title={`Short video script (${c.video.durationSeconds}s reel)`}>
              <div className="space-y-2.5">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div><label className={label} htmlFor="v-title">Title</label><input id="v-title" className={input} value={c.video.title} onChange={(e) => edit({ video: { ...c.video, title: e.target.value } })} /></div>
                  <div><label className={label} htmlFor="v-hook">Hook (first 3 seconds)</label><input id="v-hook" className={input} value={c.video.hook} onChange={(e) => edit({ video: { ...c.video, hook: e.target.value } })} /></div>
                </div>
                <div><label className={label} htmlFor="v-script">Script</label><Area id="v-script" rows={10} value={c.video.script} onChange={(v) => edit({ video: { ...c.video, script: v } })} /></div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div><label className={label} htmlFor="v-ost">On-screen text (one per line)</label><Area id="v-ost" rows={4} value={lines(c.video.onScreenText)} onChange={(v) => edit({ video: { ...c.video, onScreenText: unlines(v) } })} /></div>
                  <div><label className={label} htmlFor="v-cta">Call to action</label><input id="v-cta" className={input} value={c.video.cta} onChange={(e) => edit({ video: { ...c.video, cta: e.target.value } })} /></div>
                </div>
                <Warnings items={warn.video} />
                <AiActions kitId={kit.id} kind="video" index={0} item={c.video} language={kit.language} onSuggest={(s) => putSugg("video", s as Suggestion<unknown>)} />
                {sugg.video && (
                  <Suggestions<KitContent["video"]>
                    s={sugg.video as Suggestion<KitContent["video"]>}
                    render={(it) => <div className="font-dm text-[13px] text-[var(--a-ink-2)]"><p className="font-semibold text-[var(--a-ink)]">{it.hook}</p><p className="mt-1 line-clamp-6 whitespace-pre-wrap">{it.script}</p></div>}
                    onReplace={(it) => { edit({ video: it }); putSugg("video", null); }}
                    onDismiss={() => putSugg("video", null)}
                  />
                )}
              </div>
            </Card>
          }
          preview={<VideoPreview hook={c.video.hook} onScreenText={c.video.onScreenText} cta={c.video.cta} durationSeconds={c.video.durationSeconds} />}
          label="Reel preview"
        />
      )}

      {/* ── Landing ────────────────────────────────────────────── */}
      {tab === "landing" && (
        <TwoPane
          editor={
            <Card title="Landing page hero">
              <div className="space-y-2.5">
                <div><label className={label} htmlFor="h-head">Headline</label><input id="h-head" className={input} value={c.hero.headline} onChange={(e) => edit({ hero: { ...c.hero, headline: e.target.value } })} /></div>
                <div><label className={label} htmlFor="h-sub">Subheadline</label><Area id="h-sub" rows={2} value={c.hero.subheadline} onChange={(v) => edit({ hero: { ...c.hero, subheadline: v } })} /></div>
                <div className="grid gap-2 sm:grid-cols-[1fr_200px]">
                  <div><label className={label} htmlFor="h-bul">Bullets (one per line)</label><Area id="h-bul" rows={3} value={lines(c.hero.bullets)} onChange={(v) => edit({ hero: { ...c.hero, bullets: unlines(v) } })} /></div>
                  <div><label className={label} htmlFor="h-cta">Button</label><input id="h-cta" className={input} value={c.hero.cta} onChange={(e) => edit({ hero: { ...c.hero, cta: e.target.value } })} /></div>
                </div>
                <Warnings items={warn.hero} />
                <AiActions kitId={kit.id} kind="hero" index={0} item={c.hero} language={kit.language} onSuggest={(s) => putSugg("hero", s as Suggestion<unknown>)} />
                {sugg.hero && (
                  <Suggestions<KitContent["hero"]>
                    s={sugg.hero as Suggestion<KitContent["hero"]>}
                    render={(it) => <div className="font-dm text-[13px] text-[var(--a-ink-2)]"><p className="font-semibold text-[var(--a-ink)]">{it.headline}</p><p className="mt-1">{it.subheadline}</p></div>}
                    onReplace={(it) => { edit({ hero: it }); putSugg("hero", null); }}
                    onDismiss={() => putSugg("hero", null)}
                  />
                )}
              </div>
            </Card>
          }
          preview={<LandingPreview headline={c.hero.headline} subheadline={c.hero.subheadline} bullets={c.hero.bullets} cta={c.hero.cta} />}
          label="Landing hero preview"
        />
      )}

    </div>
  );
}

const AD_LIMITS: Record<string, Record<"headline" | "primaryText" | "description" | "cta", number>> = {
  google: { headline: 30, primaryText: 30, description: 90, cta: 0 },
  meta: { headline: 40, primaryText: 125, description: 30, cta: 0 },
  linkedin: { headline: 70, primaryText: 150, description: 0, cta: 0 },
};

function TwoPane({ editor, preview, label: aria }: { editor: ReactNode; preview: ReactNode; label: string }) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="min-w-0">{editor}</div>
      <aside aria-label={aria} className="min-w-0">
        <div className="sticky top-28 space-y-2" data-testid="preview-pane">
          <p className="a-micro">Live preview</p>
          {preview}
        </div>
      </aside>
    </div>
  );
}
