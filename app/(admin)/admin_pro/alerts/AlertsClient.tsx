"use client";

import { useState } from "react";
import { BellOff, BellRing, Check, Download, Laptop, Lock, Plus, Send, Share, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge, Button, Card, PageHeader } from "@/components/admin/ui";
import { useAdminApp, type TestResult } from "@/components/admin/app/AdminApp";

function Step({ n, done, title, children }: { n: number; done: boolean; title: string; children: React.ReactNode }) {
  return (
    <li className="relative flex gap-4 pb-8 last:pb-0">
      <span aria-hidden className="absolute left-[17px] top-10 bottom-0 w-px bg-[var(--a-border)] last:hidden" />
      <span
        className={cn(
          "relative z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-dm text-[14px] font-semibold",
          done ? "bg-[var(--a-success)] text-white" : "border border-[var(--a-border-strong)] bg-white text-[var(--a-ink)]",
        )}
      >
        {done ? <Check size={17} aria-hidden /> : n}
      </span>
      <div className="min-w-0 flex-1 pt-1.5">
        <h3 className="font-dm text-[15.5px] font-semibold text-[var(--a-ink)]">{title}</h3>
        <div className="mt-2 font-dm text-[14px] leading-relaxed text-[var(--a-ink-2)]">{children}</div>
      </div>
    </li>
  );
}

function Toggle({ on, onChange, label, desc, id }: { on: boolean; onChange: (v: boolean) => void; label: string; desc: string; id: string }) {
  return (
    <li className="flex items-center gap-4 px-5 py-3.5">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block font-dm text-[14px] font-semibold text-[var(--a-ink)]">
          {label}
        </label>
        <p className="mt-0.5 font-dm text-[12.5px] text-[var(--a-ink-3)]">{desc}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        data-testid={`alert-kind-${id.replace("kind-", "")}`}
        className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200", on ? "bg-[var(--a-success)]" : "bg-[var(--a-border-strong)]")}
      >
        <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200", on ? "left-6" : "left-1")} />
      </button>
    </li>
  );
}

export default function AlertsClient() {
  const app = useAdminApp();
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [testing, setTesting] = useState(false);
  const [localMsg, setLocalMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const on = app.push === "on";

  const status =
    app.push === "on" ? (
      <Badge tone="success" dot>
        Alerts on for this device
      </Badge>
    ) : app.push === "loading" ? (
      <Badge tone="neutral">Checking…</Badge>
    ) : (
      <Badge tone="warn" dot>
        Alerts off for this device
      </Badge>
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts & app"
        subtitle="Install the admin on your phone and computer, and get an alert the moment a booking, request, message or payment comes in."
        meta={status}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.25fr_1fr]">
        <Card padded={false}>
          <div className="relative overflow-hidden rounded-t-[var(--a-radius-card)] bg-[var(--a-ink)] px-6 py-7 text-white sm:px-8">
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#E8731C]/25 blur-3xl" />
            <p className="relative font-dm text-[11.5px] font-semibold uppercase tracking-[.16em] text-[#F9A96B]">Never miss a request</p>
            <h2 className="relative mt-2 font-syne text-[24px] font-semibold leading-tight tracking-[-0.01em] sm:text-[27px]">Three steps on each device you use</h2>
            <p className="relative mt-2 max-w-lg font-dm text-[14px] leading-relaxed text-white/70">
              Do this once on your phone and once on your computer. Each device keeps its own choices.
            </p>
          </div>
          <ol className="p-6 sm:p-8" data-testid="alerts-steps">
            <Step n={1} done={app.installed} title="Install the admin app">
              {app.installed ? (
                <p>Installed. You are using the app now.</p>
              ) : app.canInstall ? (
                <>
                  <p>One tap adds TIBLOGICS Admin to your {app.platform === "desktop" ? "computer" : "phone"}, with its own icon and window.</p>
                  <Button variant="primary" icon={Download} className="mt-3" onClick={() => void app.install()} data-testid="install-app">
                    Install the app
                  </Button>
                </>
              ) : app.platform === "ios" ? (
                <div data-testid="install-ios">
                  <p>On iPhone and iPad, alerts work once the admin is on your Home Screen. In Safari:</p>
                  <ol className="mt-3 space-y-2">
                    <li className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--a-surface-2)]"><Share size={15} aria-hidden /></span>
                      Tap <strong className="font-semibold">Share</strong> at the bottom of the screen
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--a-surface-2)]"><Plus size={15} aria-hidden /></span>
                      Choose <strong className="font-semibold">Add to Home Screen</strong>, then <strong className="font-semibold">Add</strong>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--a-surface-2)]"><Smartphone size={15} aria-hidden /></span>
                      Open <strong className="font-semibold">TIB Admin</strong> from your Home Screen and come back here
                    </li>
                  </ol>
                </div>
              ) : (
                <div data-testid="install-manual">
                  <p>
                    {app.platform === "android"
                      ? "In Chrome, open the ⋮ menu and choose Install app (or Add to Home screen)."
                      : "In Chrome or Edge, click the install icon at the right of the address bar (or open the ⋮ menu, then Install TIBLOGICS Admin)."}
                  </p>
                  <p className="mt-2 flex items-center gap-1.5 text-[13px] text-[var(--a-ink-3)]">
                    <Laptop size={14} aria-hidden /> Already installed? Open it from your apps; alerts also work in this browser tab.
                  </p>
                </div>
              )}
            </Step>

            <Step n={2} done={on} title="Turn on alerts for this device">
              {app.push === "needs-install" ? (
                <p>Install the app first (step 1). Apple only allows alerts for apps on the Home Screen.</p>
              ) : app.push === "unsupported" ? (
                <p>This browser cannot receive alerts. Use Chrome, Edge, Firefox or Safari (on iPhone, the installed app).</p>
              ) : app.push === "denied" ? (
                <div data-testid="alerts-denied">
                  <p className="flex items-start gap-2">
                    <BellOff size={16} className="mt-0.5 shrink-0 text-[var(--a-danger)]" aria-hidden />
                    Alerts are blocked for this site. Allow notifications for tiblogics.com in your browser or phone settings, then reload this page.
                  </p>
                </div>
              ) : on ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="flex items-center gap-2 font-medium text-[var(--a-success)]">
                    <BellRing size={16} aria-hidden /> On. {app.devices > 1 ? `Alerts reach ${app.devices} of your devices.` : "Alerts reach this device."}
                  </p>
                  <Button variant="ghost" size="sm" onClick={() => void app.disable()} loading={app.busy} data-testid="alerts-off">
                    Turn off here
                  </Button>
                </div>
              ) : (
                <>
                  <p>Your browser will ask once. Choose Allow.</p>
                  <Button variant="accent" icon={BellRing} className="mt-3" onClick={() => void app.enable()} loading={app.busy} disabled={app.push === "loading"} data-testid="alerts-on">
                    Turn on alerts
                  </Button>
                </>
              )}
              {app.error ? (
                <p role="alert" className="mt-2 text-[13px] font-medium text-[var(--a-danger)]">
                  {app.error}
                </p>
              ) : null}
            </Step>

            <Step n={3} done={on && !!results?.some((r) => r.ok)} title="Send yourself a test">
              <p>Check that an alert arrives, then tap it: it opens the right page.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  icon={Send}
                  disabled={!on}
                  loading={testing}
                  data-testid="alerts-test"
                  onClick={async () => {
                    setTesting(true);
                    setResults(null);
                    setLocalMsg(null);
                    setResults(await app.sendTest());
                    setTesting(false);
                  }}
                >
                  Send a test alert
                </Button>
                <Button
                  variant="ghost"
                  disabled={app.push !== "on"}
                  data-testid="alerts-local-test"
                  onClick={async () => {
                    const err = await app.localTest();
                    setLocalMsg(err ? { ok: false, text: err } : { ok: true, text: "Shown on this device. If nothing appeared, your device is hiding notifications from this browser (see below)." });
                  }}
                >
                  Show one on this device
                </Button>
              </div>

              {results ? (
                <div className="mt-3 space-y-2" role="status" data-testid="alerts-test-results">
                  {results.length === 0 ? (
                    <p className="text-[13px] text-[var(--a-danger)]">No device is registered for you. Turn alerts off and on again here (step 2).</p>
                  ) : (
                    results.map((r, i) => (
                      <p key={i} className={cn("flex items-start gap-2 text-[13px]", r.ok ? "text-[var(--a-ink-2)]" : "text-[var(--a-danger)]")}>
                        <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", r.ok ? "bg-[var(--a-success)]" : "bg-[var(--a-danger)]")} aria-hidden />
                        <span>
                          <strong className="font-semibold">{r.label}</strong>:{" "}
                          {r.ok ? `delivered to ${r.service}'s push service.` : `${r.service || "the server"} refused it (${r.error ?? "no answer"}).`}
                        </span>
                      </p>
                    ))
                  )}
                  {results.some((r) => r.ok) ? (
                    <p className="text-[13px] text-[var(--a-ink-3)]" data-testid="alerts-received">
                      {app.lastReceived
                        ? "This browser received it. If no notification appeared, your device is hiding them: see below."
                        : "Waiting for this browser to receive it (usually a few seconds)…"}
                    </p>
                  ) : null}
                </div>
              ) : null}
              {localMsg ? (
                <p className={cn("mt-2 text-[13px]", localMsg.ok ? "text-[var(--a-ink-3)]" : "text-[var(--a-danger)]")} role="status">
                  {localMsg.text}
                </p>
              ) : null}

              <details className="mt-4 rounded-[var(--a-radius-control)] border border-[var(--a-border)] bg-[var(--a-surface-2)] px-4 py-3 text-[13.5px]" data-testid="alerts-help">
                <summary className="cursor-pointer font-semibold text-[var(--a-ink)]">Nothing appears? Check these</summary>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[var(--a-ink-2)]">
                  {app.platform === "ios" ? (
                    <>
                      <li>Open the admin from its Home Screen icon (alerts don&apos;t work in a Safari tab on iPhone).</li>
                      <li>iPhone Settings › Notifications › TIB Admin › Allow Notifications on, with Lock Screen and Banners.</li>
                      <li>Turn off Focus or Do Not Disturb, or allow TIB Admin in it.</li>
                    </>
                  ) : app.platform === "android" ? (
                    <>
                      <li>Android Settings › Apps › Chrome (or TIB Admin) › Notifications: on.</li>
                      <li>Turn off Do Not Disturb, and check battery saver isn&apos;t blocking Chrome.</li>
                    </>
                  ) : (
                    <>
                      <li>Mac: System Settings › Notifications › Google Chrome (or Safari, Edge): Allow notifications, alert style Banners or Alerts.</li>
                      <li>Windows: Settings › System › Notifications: on for Chrome or Edge, and Do Not Disturb off.</li>
                      <li>Turn off Focus or Do Not Disturb on your computer.</li>
                    </>
                  )}
                  <li>In the browser, the site&apos;s notifications must be allowed (the lock icon by the address, then Notifications: Allow).</li>
                  <li>Then press &ldquo;Show one on this device&rdquo;: if that appears, alerts will too.</li>
                </ul>
              </details>
            </Step>
          </ol>
        </Card>

        <div className="space-y-6">
          <Card title="What alerts you here" subtitle={on ? "Changes apply to this device only." : "Turn on alerts to choose."} padded={false}>
            <ul className={cn("divide-y divide-[var(--a-border)]", !on && "pointer-events-none opacity-50")} aria-disabled={!on || undefined} data-testid="alert-kinds">
              {app.kinds.map((k) => (
                <Toggle
                  key={k.key}
                  id={`kind-${k.key}`}
                  label={k.label}
                  desc={k.desc}
                  on={on ? !app.muted.includes(k.key) : k.on}
                  onChange={(v) => void app.setMuted(v ? app.muted.filter((x) => x !== k.key) : [...app.muted, k.key])}
                />
              ))}
              {app.kinds.length === 0 ? <li className="px-5 py-4 font-dm text-[13px] text-[var(--a-ink-3)]">Loading…</li> : null}
            </ul>
          </Card>
          <div className="flex gap-3 rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-[var(--a-surface)] p-5">
            <Lock size={18} className="mt-0.5 shrink-0 text-[var(--a-ink-3)]" aria-hidden />
            <p className="font-dm text-[13px] leading-relaxed text-[var(--a-ink-3)]">
              Alerts go only to you, and only for areas your role can open. They carry a short summary (a name, a time, an amount), never a full message, email address or card detail, and are
              encrypted on the way. If your access changes, alerts follow at once.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
