"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Send } from "lucide-react";
import { Button, Card } from "@/components/admin/ui";

interface Settings {
  enabled: boolean;
  days: number;
  repeatDays: number;
  max: number;
}

async function call(method: string, body: unknown) {
  const res = await fetch("/api/admin/learn/nudges", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Not saved");
  return data;
}

const input =
  "h-10 w-20 rounded-[var(--a-radius-control)] border border-[var(--a-border-strong)] bg-white px-3 text-center font-dm text-[15px] tabular-nums text-[var(--a-ink)]";

/** The "come back" email settings: on/off, stall time, spacing, how many. */
export default function NudgeSettingsCard({ initial }: { initial: Settings }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);

  async function save(next = s) {
    setBusy(true);
    setMsg(null);
    try {
      await call("PATCH", next);
      setMsg({ ok: true, text: "Saved." });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Not saved" });
    } finally {
      setBusy(false);
    }
  }

  const num = (k: keyof Settings, min: number, max: number) => (
    <input
      type="number"
      min={min}
      max={max}
      value={s[k] as number}
      onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })}
      className={input}
      data-testid={`nudge-${k}`}
      aria-label={k}
    />
  );

  return (
    <Card
      title="Come-back emails"
      subtitle="When a learner who started a track goes quiet, they get a short, warm email with their progress and their next lesson."
      icon={Mail}
      action={
        <label className="inline-flex cursor-pointer items-center gap-2.5 font-dm text-[13.5px] font-semibold text-[var(--a-ink)]">
          {s.enabled ? "On" : "Off"}
          <button
            type="button"
            role="switch"
            aria-checked={s.enabled}
            aria-label="Send come-back emails"
            data-testid="nudge-enabled"
            onClick={() => {
              const next = { ...s, enabled: !s.enabled };
              setS(next);
              void save(next);
            }}
            className={`relative h-7 w-12 rounded-full transition-colors ${s.enabled ? "bg-[var(--a-success)]" : "bg-[var(--a-border-strong)]"}`}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left] ${s.enabled ? "left-6" : "left-1"}`} />
          </button>
        </label>
      }
    >
      <div className={`flex flex-wrap items-end gap-x-6 gap-y-4 ${s.enabled ? "" : "opacity-60"}`}>
        <label className="font-dm text-[13.5px] text-[var(--a-ink-2)]">
          <span className="mb-1.5 block font-semibold text-[var(--a-ink)]">Stall time</span>
          {num("days", 2, 60)} <span className="ml-1.5">days with no learning</span>
        </label>
        <label className="font-dm text-[13.5px] text-[var(--a-ink-2)]">
          <span className="mb-1.5 block font-semibold text-[var(--a-ink)]">Then every</span>
          {num("repeatDays", 2, 60)} <span className="ml-1.5">days</span>
        </label>
        <label className="font-dm text-[13.5px] text-[var(--a-ink-2)]">
          <span className="mb-1.5 block font-semibold text-[var(--a-ink)]">Up to</span>
          {num("max", 1, 3)} <span className="ml-1.5">emails</span>
        </label>
        <Button variant="primary" onClick={() => void save()} disabled={!dirty} loading={busy} data-testid="nudge-save">
          Save
        </Button>
        {msg ? (
          <p role="status" className={`font-dm text-[13px] font-medium ${msg.ok ? "text-[var(--a-success)]" : "text-[var(--a-danger)]"}`}>
            {msg.text}
          </p>
        ) : null}
      </div>
      <p className="mt-4 font-dm text-[12.5px] leading-relaxed text-[var(--a-ink-3)]">
        With these settings, a learner gets the first email after {s.days} days without learning
        {s.max > 1 ? `, then up to ${s.max - 1} more, ${s.repeatDays} days apart` : ""}. Coming back resets the count. Never sent to learners under 18,
        suspended accounts, people who unsubscribed from ARFA emails, or about a track they can no longer open. Each email has a one-click way to stop.
      </p>
    </Card>
  );
}

/** "Send now" for one stalled learner (the same rules apply). */
export function SendNowButton({ studentId }: { studentId: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "sent" | string>("idle");
  if (state === "sent") return <span className="font-dm text-[12.5px] font-semibold text-[var(--a-success)]">Sent</span>;
  return (
    <span className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="secondary"
        icon={Send}
        loading={state === "busy"}
        data-testid="nudge-send-now"
        onClick={async () => {
          setState("busy");
          try {
            await call("POST", { studentId });
            setState("sent");
            router.refresh();
          } catch (e) {
            setState(e instanceof Error ? e.message : "Not sent");
          }
        }}
      >
        Send now
      </Button>
      {state !== "idle" && state !== "busy" ? <span className="max-w-[16rem] text-right font-dm text-[11.5px] text-[var(--a-danger)]">{state}</span> : null}
    </span>
  );
}
