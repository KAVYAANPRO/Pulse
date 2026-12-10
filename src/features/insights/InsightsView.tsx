import { useMemo, useState } from 'react';
import { Calendar, Sparkles, TrendingUp } from 'lucide-react';
import { formatReadableDate, formatShortDate, getLast28Dates } from '../../domain/dates';
import { computeEnergyLens, MIN_ENERGY_COMPARISON_SAMPLES } from '../../domain/energy';
import {
  computeDailyMinutesMap,
  computeWeeklyComparison,
  formatMinutesDisplay,
} from '../../domain/metrics';
import type { Activity, WeeklySummary } from '../../domain/types';

interface InsightsViewProps {
  activities: Activity[];
  summary: WeeklySummary;
  todayStr: string;
  onApplyGoal: (minutes: number) => Promise<void>;
}

export function InsightsView({
  activities,
  summary,
  todayStr,
  onApplyGoal,
}: InsightsViewProps) {
  const energyLens = useMemo(
    () => computeEnergyLens(activities, todayStr),
    [activities, todayStr],
  );
  const comparison = useMemo(
    () => computeWeeklyComparison(activities, todayStr),
    [activities, todayStr],
  );
  const dailyMap = useMemo(() => computeDailyMinutesMap(activities), [activities]);
  const last28Dates = useMemo(() => getLast28Dates(todayStr), [todayStr]);

  const [selectedDay, setSelectedDay] = useState<string>(todayStr);
  const [previewGoal, setPreviewGoal] = useState<number>(summary.goalMinutes);
  const [savingGoal, setSavingGoal] = useState(false);

  const selectedDayInfo = dailyMap.get(selectedDay);
  const previewProgress =
    previewGoal > 0 ? Math.round((summary.totalMinutes / previewGoal) * 100) : 0;
  const previewRemaining = Math.max(0, previewGoal - summary.totalMinutes);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Descriptive insights · {formatShortDate(summary.windowStart)} – {formatShortDate(summary.windowEnd)}
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Insights & Energy Lens</h1>
      </div>

      {/* Weekly Comparison */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-[var(--accent-neon)]" aria-hidden="true" />
          <h2 className="text-base font-bold">7-day comparison</h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Current rolling 7 days vs. the preceding 7 days.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[var(--bg-canvas)] p-3.5">
            <p className="text-xs text-[var(--text-muted)]">Current 7 days</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums">
              {formatMinutesDisplay(comparison.currentMinutes)} min
            </p>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {comparison.currentActiveDays} active days
            </p>
          </div>

          <div className="rounded-xl bg-[var(--bg-canvas)] p-3.5">
            <p className="text-xs text-[var(--text-muted)]">Previous 7 days</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums">
              {formatMinutesDisplay(comparison.previousMinutes)} min
            </p>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {comparison.previousActiveDays} active days
            </p>
          </div>

          <div className="rounded-xl bg-[var(--bg-canvas)] p-3.5">
            <p className="text-xs text-[var(--text-muted)]">Difference</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums">
              {comparison.absoluteDiffMinutes >= 0 ? '+' : ''}
              {formatMinutesDisplay(comparison.absoluteDiffMinutes)} min
            </p>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {comparison.percentChange !== null
                ? `${comparison.percentChange >= 0 ? '+' : ''}${Math.round(comparison.percentChange)}% vs prior week`
                : 'No prior week baseline'}
            </p>
          </div>
        </div>
      </section>

      {/* Energy Lens */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[var(--accent-neon)]" aria-hidden="true" />
          <h2 className="text-base font-bold">Energy Lens</h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Descriptive summary of self-reported post-activity energy (1–5). Comparisons require at
          least {MIN_ENERGY_COMPARISON_SAMPLES} logged sessions per activity type; correlation does
          not imply causation.
        </p>

        {energyLens.totalCount === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center text-sm text-[var(--text-muted)]">
            Log activities with energy ratings (1–5) to see your Energy Lens breakdown.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[var(--bg-canvas)] p-3.5">
                <p className="text-xs text-[var(--text-muted)]">Overall mean rating</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums">
                  {energyLens.overallMean?.toFixed(1)} / 5
                </p>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  {energyLens.totalCount} total sessions
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-canvas)] p-3.5">
                <p className="text-xs text-[var(--text-muted)]">This week mean</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums">
                  {energyLens.currentWeekMean !== null
                    ? `${energyLens.currentWeekMean.toFixed(1)} / 5`
                    : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-canvas)] p-3.5">
                <p className="text-xs text-[var(--text-muted)]">Weekly trend</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums">
                  {energyLens.trendDelta !== null
                    ? `${energyLens.trendDelta >= 0 ? '+' : ''}${energyLens.trendDelta.toFixed(1)}`
                    : 'Unavailable'}
                </p>
              </div>
            </div>

            {energyLens.comparableTypes.length === 0 ? (
              <p className="rounded-xl bg-[var(--bg-canvas)] p-3.5 text-xs text-[var(--text-muted)]">
                Not enough samples for type comparison yet. Log at least{' '}
                {MIN_ENERGY_COMPARISON_SAMPLES} sessions for an activity type to compare averages.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="visually-hidden">
                    Mean post-activity energy rating by activity type
                  </caption>
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                      <th scope="col" className="py-2 pr-3 font-semibold">Activity type</th>
                      <th scope="col" className="py-2 px-3 font-semibold">Samples</th>
                      <th scope="col" className="py-2 pl-3 text-right font-semibold">Mean energy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {energyLens.byType.map((item) => (
                      <tr
                        key={item.typeId}
                        className="border-b border-[var(--border-subtle)] last:border-0"
                      >
                        <td className="py-2 pr-3 font-medium">
                          {item.label}
                          {!item.eligibleForComparison && (
                            <span className="ml-2 text-xs text-[var(--text-muted)]">
                              (needs {MIN_ENERGY_COMPARISON_SAMPLES}+ for comparison)
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 tabular-nums">{item.count}</td>
                        <td className="py-2 pl-3 text-right font-semibold tabular-nums">
                          {item.meanEnergy.toFixed(1)} / 5
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 28-Day Activity Calendar */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-[var(--accent-neon)]" aria-hidden="true" />
          <h2 className="text-base font-bold">28-day activity calendar</h2>
        </div>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Neutral record view of your last 28 local calendar days. Select any date to inspect.
        </p>

        <div className="mt-4 grid grid-cols-7 gap-2" role="group" aria-label="Last 28 days">
          {last28Dates.map((dateStr) => {
            const info = dailyMap.get(dateStr);
            const isSelected = selectedDay === dateStr;
            const hasActivity = Boolean(info && info.minutes > 0);
            const dayNum = Number(dateStr.slice(8, 10));
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDay(dateStr)}
                aria-pressed={isSelected}
                aria-label={`${formatReadableDate(dateStr)}: ${
                  hasActivity
                    ? `${formatMinutesDisplay(info!.minutes)} minutes`
                    : 'No recorded activity'
                }`}
                className={`flex min-h-11 flex-col items-center justify-center rounded-xl border p-1.5 text-xs transition-colors ${
                  isSelected
                    ? 'border-[var(--btn-primary-bg)] ring-2 ring-[var(--focus-ring)]'
                    : 'border-[var(--border-subtle)]'
                } ${
                  hasActivity
                    ? 'bg-[var(--bg-elevated)] font-bold text-[var(--text-primary)]'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                }`}
              >
                <span className="tabular-nums">{dayNum}</span>
                <span className="text-[10px] tabular-nums">
                  {hasActivity ? `${Math.round(info!.minutes)}m` : '·'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-xl bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm">
          <span className="font-semibold">{formatReadableDate(selectedDay)}:</span>{' '}
          {selectedDayInfo ? (
            <span className="tabular-nums">
              {formatMinutesDisplay(selectedDayInfo.minutes)} min across {selectedDayInfo.count}{' '}
              {selectedDayInfo.count === 1 ? 'session' : 'sessions'}.
            </span>
          ) : (
            <span className="text-[var(--text-muted)]">No activity recorded on this date.</span>
          )}
        </div>
      </section>

      {/* Goal Preview (non-mutating until Save) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-base font-bold">Goal preview</h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Explore a hypothetical weekly target without changing your saved goal until you apply it.
        </p>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <label htmlFor="goal-preview-range" className="block text-xs font-semibold">
              Preview target: <span className="tabular-nums">{previewGoal} min/week</span>
            </label>
            <input
              id="goal-preview-range"
              type="range"
              min={30}
              max={600}
              step={15}
              value={previewGoal}
              onChange={(e) => setPreviewGoal(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </div>

          <div className="rounded-xl bg-[var(--bg-canvas)] px-4 py-3 text-sm tabular-nums">
            <p>
              Preview progress: <strong>{previewProgress}%</strong>
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Remaining: {formatMinutesDisplay(previewRemaining)} min
            </p>
          </div>

          <button
            type="button"
            disabled={savingGoal || previewGoal === summary.goalMinutes}
            onClick={async () => {
              setSavingGoal(true);
              try {
                await onApplyGoal(previewGoal);
              } finally {
                setSavingGoal(false);
              }
            }}
            className="min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2 text-sm font-semibold text-[var(--btn-primary-text)] disabled:opacity-50"
          >
            {savingGoal ? 'Saving...' : 'Apply as weekly goal'}
          </button>
        </div>
      </section>
    </div>
  );
}
