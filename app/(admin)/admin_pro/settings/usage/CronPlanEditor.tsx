"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";

// Each scheduled job: what it does, how often it runs, and "Run now".

const ABOUT: Record<string, string> = {
  exams: "Submits final exams left running past their time limit.",
  blueprints: "Finishes Automation Blueprints whose write-up was interrupted (AI).",
  live: "Live session reminders (24 h and 1 h before) and recordings. Keep hourly.",
  growth: "Publishes scheduled social posts; drafts posts for new content (AI).",
  outreach: "Sends approved cold emails; enriches new leads (AI).",
  comms: "Sends scheduled messages to learners.",
  videos: "Makes up to 2 narrated lesson videos per run (AI voice).",
  carts: "Abandoned-cart emails; trims old page views.",
  monitor: "Weekly Readiness Monitor rescans for subscribers.",
  cohorts: "Cohort reminders, falling-behind nudges, reply digests.",
  reminders: "Study reminders at each learner's chosen hour. Keep hourly.",
  scanner: "Website scanner follow-ups, report emails, paid reports; trims logs.",
  pm: "Command Center: recurring expenses, invoices, task reminders, digests.",
  news: "AI Times: checks the news and publishes (AI).",
  translate: "French and Swahili translation of new content (AI).",
  teams: "Team plan reminders, manager digests, monthly reports.",
  recaps: "Lesson recaps (AI).",
  scholarship: "Scholarship reminders and sponsor reports.",
  maintenance: "Trims old logs to keep database storage down.",
};
const LABEL: Record<string, string> = { hourly: "Every hour", "3h": "Every 3 hours", "6h": "Every 6 hours", daily: "Daily (03:07 UTC)", off: "Off" };

export default function CronPlanEditor({ jobs }: { jobs: Array<{ name: string; choice: string; def: string }> }) {
  const router = useRouter();
  const [plan, setPlan] = useState<Record<string, string>>(Object.fromEntries(jobs.map((j) => [j.name, j.choice])));
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, string>>({});

  async function post(body: unknown) {
    const res = await fetch("/api/admin/cron", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as { error?: string; result?: string };
    if (!res.ok) throw new Error(data.error || "Failed");
    return data;
  }
  async function save() {
    setBusy("save");
    setMsg(null);
    try {
      // Only what differs from each job's default is stored.
      const changed = Object.fromEntries(jobs.filter((j) => plan[j.name] !== j.def).map((j) => [j.name, plan[j.name]]));
      await post({ action: "plan", plan: changed });
      setMsg("Saved. The next batch uses this schedule.");
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(null);
    }
  }
  async function run(name: string) {
    setBusy(name);
    try {
      const data = await post({ action: "run", job: name });
      setResults((r) => ({ ...r, [name]: data.result ?? "done" }));
    } catch (err) {
      setResults((r) => ({ ...r, [name]: err instanceof Error ? err.message : "Failed" }));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-4" data-testid="cron-editor">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] font-dm text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-[.08em] text-[var(--a-ink-3)]">
              <th className="py-2 pr-3">Job</th>
              <th className="py-2 pr-3">What it does</th>
              <th className="py-2 pr-3">Runs</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--a-border)]">
            {jobs.map((j) => (
              <tr key={j.name} data-testid={`cron-${j.name}`}>
                <td className="whitespace-nowrap py-2 pr-3 font-semibold text-[var(--a-ink)]">{j.name}</td>
                <td className="py-2 pr-3 text-[var(--a-ink-3)]">
                  {ABOUT[j.name] ?? ""}
                  {results[j.name] && <span className="mt-0.5 block break-all text-[11px] text-[var(--a-ink-2)]">Last run: {results[j.name]}</span>}
                </td>
                <td className="py-2 pr-3">
                  <select
                    value={plan[j.name]}
                    onChange={(e) => setPlan({ ...plan, [j.name]: e.target.value })}
                    className={`rounded-lg border border-[var(--a-border)] bg-[var(--a-surface)] px-2 py-1.5 ${plan[j.name] === "off" ? "text-red-600" : "text-[var(--a-ink)]"}`}
                    aria-label={`How often ${j.name} runs`}
                  >
                    {Object.entries(LABEL).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                        {v === j.def ? " (default)" : ""}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-2">
                  <button type="button" onClick={() => run(j.name)} disabled={!!busy} className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--a-border)] px-2.5 py-1.5 text-[var(--a-blue)] hover:border-[var(--a-blue)] disabled:opacity-50" data-testid={`cron-run-${j.name}`}>
                    {busy === j.name ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Play size={13} aria-hidden />} Run now
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={!!busy} className="inline-flex items-center gap-2 rounded-xl bg-[var(--a-blue)] px-4 py-2.5 font-dm text-sm font-semibold text-white disabled:opacity-60" data-testid="cron-save">
          {busy === "save" && <Loader2 size={15} className="animate-spin" aria-hidden />} Save schedule
        </button>
        {msg && <span role="status" className="font-dm text-sm text-[var(--a-ink-2)]">{msg}</span>}
      </div>
    </div>
  );
}
