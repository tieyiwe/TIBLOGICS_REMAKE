import Link from "next/link";
import { Award, CircleCheck, Clock, MailCheck, Sparkles, TrendingUp, UserCheck } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/admin/ui";
import { tableStyles } from "@/components/admin/ui/DataTable";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import { LEARN_TABS } from "../tabs";
import { progressOverview } from "@/lib/learn/nudges/overview";
import { getNudgeSettings } from "@/lib/learn/nudges/settings";
import NudgeSettingsCard, { SendNowButton } from "./NudgeSettingsCard";

// Admin › ARFA · AI Academy › Progress: how learners move through each track,
// who finished, who went quiet, and the "come back" emails (lib/learn/nudges).
export const dynamic = "force-dynamic";
export const metadata = { title: "Progress & completions" };

const day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const ago = (d: Date) => {
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
};

export default async function ProgressPage() {
  await requireAdminPage();
  const settings = await getNudgeSettings();
  const o = await progressOverview(settings.days);
  const t = o.totals;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress & completions"
        subtitle="How learners move through each track, who finished, and who went quiet. Learners who stall get a warm email inviting them back."
        tabs={LEARN_TABS}
        activeTab="/admin_pro/learn/progress"
        className="mb-0"
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(160px,1fr))]" data-testid="progress-kpis">
        <StatCard label="Learning this week" value={t.activeWeek} icon={Sparkles} tone="navy" hint="did a lesson, check, quiz or lab" />
        <StatCard label="Tracks in progress" value={t.inProgress} icon={TrendingUp} hint="started, not finished" />
        <StatCard label="Tracks completed" value={t.completed} icon={CircleCheck} tone="success" hint={`${t.completed30} in the last 30 days`} />
        <StatCard label="Certificates" value={t.certificates30} icon={Award} tone="orange" hint="issued in the last 30 days" />
        <StatCard label="Stalled" value={t.stalled} icon={Clock} tone="warn" hint={`no learning for ${settings.days}+ days`} />
        <StatCard label="Came back" value={t.back30} icon={UserCheck} tone="success" hint={`after ${t.nudges30} email${t.nudges30 === 1 ? "" : "s"} (30 days)`} />
      </div>

      <NudgeSettingsCard initial={settings} />

      <Card title="By track" subtitle="Started = at least one lesson done. Completed = every lesson done. Stalled = in progress, nothing for the set number of days." padded={false}>
        <div className={tableStyles.wrap + " rounded-none border-0 shadow-none"}>
          <table className={tableStyles.table} data-testid="progress-tracks">
            <thead className={tableStyles.thead}>
              <tr>
                <th className={tableStyles.th}>Track</th>
                <th className={tableStyles.th + " text-right"}>Started</th>
                <th className={tableStyles.th + " text-right"}>In progress</th>
                <th className={tableStyles.th + " text-right"}>Completed</th>
                <th className={tableStyles.th}>Completion rate</th>
                <th className={tableStyles.th + " text-right"}>Avg. progress</th>
                <th className={tableStyles.th + " text-right"}>Stalled</th>
                <th className={tableStyles.th + " text-right"}>Certificates</th>
              </tr>
            </thead>
            <tbody>
              {o.tracks.map((x) => {
                const rate = x.started ? Math.round((x.completed / x.started) * 100) : 0;
                return (
                  <tr key={x.trackId} className={tableStyles.tr}>
                    <td className={tableStyles.td}>
                      <span className="font-semibold text-[var(--a-ink)]">{x.title}</span>
                      <span className="block text-[12px] text-[var(--a-ink-3)]">{x.lessons} lessons</span>
                    </td>
                    <td className={tableStyles.td + " text-right tabular-nums"}>{x.started}</td>
                    <td className={tableStyles.td + " text-right tabular-nums"}>{x.inProgress}</td>
                    <td className={tableStyles.td + " text-right tabular-nums"}>{x.completed}</td>
                    <td className={tableStyles.td}>
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-[var(--a-surface-3)]">
                          <span className="block h-full rounded-full bg-[var(--a-success)]" style={{ width: `${rate}%` }} />
                        </span>
                        <span className="whitespace-nowrap tabular-nums text-[12.5px]">{x.started ? `${rate}%` : "–"}</span>
                      </span>
                    </td>
                    <td className={tableStyles.td + " text-right tabular-nums"}>{x.started ? `${x.avgPercent}%` : "–"}</td>
                    <td className={tableStyles.td + " text-right tabular-nums"}>{x.stalled > 0 ? <Badge tone="warn">{x.stalled}</Badge> : 0}</td>
                    <td className={tableStyles.td + " text-right tabular-nums"}>{x.certificates}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Stalled learners" subtitle={`In a track, nothing for ${settings.days}+ days (last 90 days). Furthest along first.`} padded={false} action={<Badge tone="warn">{o.stalled.length}</Badge>}>
          {o.stalled.length === 0 ? (
            <EmptyState icon={CircleCheck} title="Nobody has stalled" body="Every learner in a track has been active recently." compact />
          ) : (
            <ul className="divide-y divide-[var(--a-border)]" data-testid="progress-stalled">
              {o.stalled.slice(0, 60).map((s) => (
                <li key={s.studentId} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin_pro/learn/learners/${s.studentId}`} className="font-semibold text-[var(--a-ink)] hover:underline">
                      {s.name}
                    </Link>
                    <p className="truncate text-[12.5px] text-[var(--a-ink-3)]">
                      {s.track} · {s.percent}% · last active {ago(s.lastActive)}
                    </p>
                    <p className="text-[12px] text-[var(--a-ink-3)]">
                      {s.nudges > 0 ? `${s.nudges} email${s.nudges === 1 ? "" : "s"} sent, last ${s.lastNudge ? day(s.lastNudge) : ""}` : "No email yet"}
                    </p>
                  </div>
                  <SendNowButton studentId={s.studentId} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent completions" subtitle="Learners who finished every lesson of a track." padded={false}>
          {o.completions.length === 0 ? (
            <EmptyState icon={Award} title="No completions yet" body="Finished tracks will show here." compact />
          ) : (
            <ul className="divide-y divide-[var(--a-border)]" data-testid="progress-completions">
              {o.completions.map((c, i) => (
                <li key={`${c.studentId}-${i}`} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--a-success-bg)] text-[var(--a-success)]">
                    <CircleCheck size={16} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin_pro/learn/learners/${c.studentId}`} className="font-semibold text-[var(--a-ink)] hover:underline">
                      {c.name}
                    </Link>
                    <p className="truncate text-[12.5px] text-[var(--a-ink-3)]">{c.track}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[12.5px] tabular-nums text-[var(--a-ink-2)]">{day(c.at)}</p>
                    {c.certified ? <Badge tone="success">Certificate</Badge> : <Badge tone="neutral">Exam to go</Badge>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <p className="flex items-center gap-2 text-[12.5px] text-[var(--a-ink-3)]">
        <MailCheck size={14} aria-hidden /> Emails go out every hour with the study reminders, up to 60 per hour, in the learner&apos;s language (English or French).
      </p>
    </div>
  );
}
