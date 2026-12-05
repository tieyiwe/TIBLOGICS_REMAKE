import type { ScoreStats } from "@/lib/analytics/score-stats";
import { Panel } from "../../analytics/kit";

// One scanner's first-test scores: totals, the average, and the score bands.

const int = (n: number) => n.toLocaleString("en-US");
const num = (n: number | null) => (n == null ? "–" : n.toLocaleString("en-US", { maximumFractionDigits: 1 }));

export default function ScoreStatsPanel({ title, s, testid, note }: { title: string; s: ScoreStats; testid: string; note: string }) {
  const max = Math.max(1, ...s.bands.map((b) => b.n));
  return (
    <Panel title={title} subtitle={note}>
      <div data-testid={testid}>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["Sites tested", int(s.sites), "first test of each site"],
            ["Average score", num(s.average), "out of 100"],
            ["Median score", num(s.median), "half above, half below"],
            ["80 and above", s.sites ? `${num(s.atLeast80.pct)}%` : "–", `${int(s.atLeast80.n)} site${s.atLeast80.n === 1 ? "" : "s"}`],
          ].map(([label, value, sub]) => (
            <div key={label} className="rounded-lg bg-[var(--a-surface-2)] px-3 py-2.5">
              <dt className="font-dm text-[11px] uppercase tracking-[.06em] text-[var(--a-ink-3)]">{label}</dt>
              <dd className="mt-1 font-dm text-xl font-bold tabular-nums text-[var(--a-ink)]" data-stat={label}>{value}</dd>
              <dd className="font-dm text-[11px] text-[var(--a-ink-3)]">{sub}</dd>
            </div>
          ))}
        </dl>
        {s.sites === 0 ? (
          <p className="mt-4 font-dm text-sm text-[var(--a-ink-3)]">No first tests in this period.</p>
        ) : (
          <div className="mt-4 font-dm text-sm" role="table" aria-label={`${title}: score bands`}>
            <div role="row" className="grid grid-cols-[88px_minmax(0,1fr)_44px_60px] items-center gap-3 pb-1.5 text-[11px] uppercase tracking-[.08em] text-[var(--a-ink-3)]">
              <span role="columnheader" className="font-semibold">Score</span>
              <span role="columnheader" aria-label="Share" />
              <span role="columnheader" className="text-right font-semibold">Sites</span>
              <span role="columnheader" className="text-right font-semibold">%</span>
            </div>
            {s.bands.map((b) => (
              <div key={b.key} role="row" data-band={b.key} className="grid grid-cols-[88px_minmax(0,1fr)_44px_60px] items-center gap-3 py-1.5">
                <span role="cell" className="whitespace-nowrap font-semibold text-[var(--a-ink)]">
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: b.color }} aria-hidden />
                  {b.label}
                </span>
                <span role="cell" className="block h-2.5 overflow-hidden rounded-full bg-[var(--a-surface-2)]">
                  <span className="block h-full rounded-full" style={{ width: `${(b.n / max) * 100}%`, background: b.color }} />
                </span>
                <span role="cell" className="whitespace-nowrap text-right font-semibold tabular-nums text-[var(--a-ink)]" data-n>{int(b.n)}</span>
                <span role="cell" className="whitespace-nowrap text-right tabular-nums text-[var(--a-ink-2)]" data-pct>{num(b.pct)}%</span>
              </div>
            ))}
          </div>
        )}
        {s.improved.sites > 0 && (
          <p className="mt-3 rounded-lg bg-[#E8F6EF] px-3 py-2 font-dm text-[13px] text-[#14603F]" data-testid={`${testid}-improved`}>
            Measured again later: {int(s.improved.sites)} site{s.improved.sites === 1 ? "" : "s"}, average {num(s.improved.before)} on the first test → {num(s.improved.after)} on the latest.
          </p>
        )}
      </div>
    </Panel>
  );
}
