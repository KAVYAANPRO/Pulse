import { useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Info,
  Play,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ActivityIcon } from '../../components/ActivityIcon';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { getActivityType } from '../../domain/catalog';
import { formatReadableDate, formatShortDate, parseLocalDate } from '../../domain/dates';
import { computeEnergyLens } from '../../domain/energy';
import { evaluateAgeAdvisory } from '../../domain/guidance';
import { formatMinutesDisplay, sortActivitiesNewestFirst } from '../../domain/metrics';
import type { Activity, GoalAlert, InactivityAlert, WeeklySummary } from '../../domain/types';

interface HomeViewProps {
  summary: WeeklySummary;
  inactivityAlert: InactivityAlert;
  goalAlert: GoalAlert;
  activities: Activity[];
  isDemo: boolean;
  displayName?: string;
  age?: number;
  todayStr: string;
  onOpenLogModal: () => void;
  onGoToExercise: () => void;
  onOpenCoach: () => void;
  onOpenWrapped: () => void;
  onReplayRoute: (activity: Activity) => void;
  onEditActivity: (activity: Activity) => void;
  onDeleteActivity: (activity: Activity) => void;
  onQuickUpdateGoal: (newGoalMinutes: number) => Promise<void>;
}

const WEEKDAY_NAMES = [
  'Sundays',
  'Mondays',
  'Tuesdays',
  'Wednesdays',
  'Thursdays',
  'Fridays',
  'Saturdays',
];

export function HomeView({
  summary,
  inactivityAlert,
  goalAlert,
  activities,
  isDemo,
  displayName,
  age,
  todayStr,
  onOpenLogModal,
  onGoToExercise,
  onOpenCoach,
  onOpenWrapped,
  onReplayRoute,
  onEditActivity,
  onDeleteActivity,
  onQuickUpdateGoal,
}: HomeViewProps) {
  const [showTableAlt, setShowTableAlt] = useState(false);
  const [showWeeklyInfo, setShowWeeklyInfo] = useState(false);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(String(summary.goalMinutes));
  const [goalError, setGoalError] = useState<string | null>(null);

  const recentActivities = sortActivitiesNewestFirst(activities).slice(0, 5);
  const energyLens = computeEnergyLens(activities, todayStr);
  const topEnergyType = energyLens.byType[0] ?? null;

  // Compute most active weekday pattern across recorded history
  const weekdayMinutes = new Array<number>(7).fill(0);
  for (const a of activities) {
    const d = parseLocalDate(a.date);
    if (d) {
      weekdayMinutes[d.getDay()] = (weekdayMinutes[d.getDay()] ?? 0) + a.durationSeconds / 60;
    }
  }
  let peakDayIdx = 0;
  let peakDayMins = 0;
  weekdayMinutes.forEach((m, i) => {
    if (m > peakDayMins) {
      peakDayMins = m;
      peakDayIdx = i;
    }
  });
  const mostActiveWeekday = peakDayMins > 0 ? WEEKDAY_NAMES[peakDayIdx] : null;
  const ageGoalAdvisory = !isDemo ? evaluateAgeAdvisory(age, summary.goalMinutes, 'goal') : null;
  const ageLoggedAdvisory = !isDemo ? evaluateAgeAdvisory(age, summary.totalMinutes, 'logged') : null;
  const activeAdvisory =
    ageLoggedAdvisory?.level === 'caution'
      ? ageLoggedAdvisory
      : ageGoalAdvisory?.level === 'caution'
        ? ageGoalAdvisory
        : ageGoalAdvisory;

  const selectedCategory = selectedTypeId
    ? summary.categoryTotals.find((c) => c.typeId === selectedTypeId) ?? null
    : null;
  const selectedCategorySessions = selectedCategory
    ? sortActivitiesNewestFirst(
        activities.filter(
          (a) =>
            a.typeId === selectedCategory.typeId &&
            a.date >= summary.windowStart &&
            a.date <= summary.windowEnd,
        ),
      )
    : [];
  const selectedCategoryAvgEnergy =
    selectedCategorySessions.length > 0
      ? selectedCategorySessions.reduce((acc, a) => acc + a.energy, 0) /
        selectedCategorySessions.length
      : null;

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (summary.ringPercent / 100) * circumference;

  const handleGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(goalInput);
    if (!Number.isFinite(val) || val <= 0 || val > 10080) {
      setGoalError('Enter a goal between 1 and 10,080 minutes.');
      return;
    }
    try {
      setGoalError(null);
      await onQuickUpdateGoal(val);
      setEditingGoal(false);
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Could not update goal.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Rolling 7 days · {formatShortDate(summary.windowStart)} – {formatShortDate(summary.windowEnd)}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {!isDemo && displayName ? `Welcome, ${displayName}` : 'Move. Understand. Thrive.'}
          </h1>
          {isDemo && (
            <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
              Viewing isolated fictional demo workspace. No personal data is collected.
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            data-tour="log-btn"
            onClick={onOpenLogModal}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--btn-primary-text)] transition-transform hover:-translate-y-0.5"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Log activity
          </button>
          <button
            type="button"
            onClick={onGoToExercise}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
          >
            <Play className="h-4 w-4 text-[var(--accent-neon)]" aria-hidden="true" />
            Start exercise
          </button>
          <button
            type="button"
            onClick={onOpenWrapped}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
          >
            <Trophy className="h-4 w-4 text-[var(--accent-neon)]" aria-hidden="true" />
            PULSE Wrapped
          </button>
        </div>
      </section>

      {/* Two data-derived alerts (F6) */}
      <section aria-label="Activity alerts" className="grid gap-3 md:grid-cols-2">
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 ${
            inactivityAlert.status === 'inactive'
              ? 'border-[var(--accent-neon)] bg-[var(--bg-elevated)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
          }`}
        >
          {inactivityAlert.status === 'inactive' ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-neon)]" aria-hidden="true" />
          ) : (
            <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          )}
          <div className="text-sm">
            <p className="font-semibold">
              {inactivityAlert.status === 'inactive'
                ? '3+ day activity gap'
                : inactivityAlert.status === 'no-history'
                  ? 'Getting started'
                  : 'Recent activity'}
            </p>
            <p className="mt-0.5 text-[var(--text-muted)]">{inactivityAlert.message}</p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          {goalAlert.status === 'goal-met' ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-success)]" aria-hidden="true" />
          ) : (
            <Target className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-neon)]" aria-hidden="true" />
          )}
          <div className="text-sm">
            <p className="font-semibold">
              {goalAlert.status === 'goal-met' ? 'Weekly goal met' : 'Weekly goal progress'}
            </p>
            <p className="mt-0.5 text-[var(--text-muted)]">{goalAlert.message}</p>
          </div>
        </div>
      </section>

      {/* Age-based public health advisory (when age is provided) */}
      {activeAdvisory && activeAdvisory.level === 'caution' && (
        <section
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[var(--accent-neon)] bg-[var(--bg-elevated)] p-4 text-sm"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-neon)]" aria-hidden="true" />
          <div>
            <p className="font-bold">{activeAdvisory.title}</p>
            <p className="mt-0.5 text-[var(--text-muted)]">{activeAdvisory.message}</p>
          </div>
        </section>
      )}

      {/* PULSE Intelligence Bento Banner */}
      <section
        data-tour="pulse-intelligence"
        aria-label="PULSE Intelligence"
        className="theme-surface rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent-neon)]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-neon)]">
                PULSE Intelligence
              </p>
              <h2 className="text-base font-extrabold">Discover What Moves You</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCoach}
            className="min-h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-xs font-bold hover:bg-[var(--bg-elevated)]"
          >
            Ask PULSE
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl bg-[var(--bg-canvas)] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Energy Pattern
            </p>
            {topEnergyType ? (
              <p className="mt-1.5 text-sm font-medium">
                <strong className="text-xl font-black text-[var(--accent-neon)] tabular-nums">
                  {topEnergyType.meanEnergy.toFixed(1)} / 5
                </strong>{' '}
                — <strong>{topEnergyType.label}</strong> has the highest average post-activity
                energy in your sessions.
              </p>
            ) : (
              <p className="mt-1.5 text-sm text-[var(--text-muted)]">
                Log sessions with energy ratings to reveal what boosts your energy most.
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--bg-canvas)] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Weekly Rhythm
            </p>
            {mostActiveWeekday ? (
              <p className="mt-1.5 text-sm font-medium">
                <strong className="text-lg font-extrabold">{mostActiveWeekday}</strong> are your
                most active day ({formatMinutesDisplay(peakDayMins)} min logged).
              </p>
            ) : (
              <p className="mt-1.5 text-sm text-[var(--text-muted)]">
                Your weekly rhythm pattern will appear once you log activities.
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--bg-canvas)] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              7-Day Momentum
            </p>
            <p className="mt-1.5 text-sm font-medium">
              <strong className="text-xl font-black tabular-nums">
                <AnimatedNumber value={summary.totalMinutes} /> min
              </strong>{' '}
              across <strong>{summary.activeDays} active days</strong>.{' '}
              {isDemo && <span className="text-xs text-[var(--text-muted)]">(Fictional demo)</span>}
            </p>
          </div>
        </div>
      </section>

      {/* Weekly Ring & Metrics + Activity Type Chart (F5) */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div
          data-tour="weekly-ring"
          className="theme-surface rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">Weekly target</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowWeeklyInfo((v) => !v)}
                aria-expanded={showWeeklyInfo}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
              >
                <Info className="h-3.5 w-3.5 text-[var(--accent-neon)]" aria-hidden="true" />
                Weekly info
                {showWeeklyInfo ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGoalInput(String(summary.goalMinutes));
                  setEditingGoal((prev) => !prev);
                  setGoalError(null);
                }}
                className="min-h-9 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--btn-primary-bg)] hover:bg-[var(--bg-elevated)]"
              >
                {editingGoal ? 'Close' : 'Edit goal'}
              </button>
            </div>
          </div>

          {showWeeklyInfo && (
            <div className="mt-3 space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Rolling window:</span>
                <span className="font-semibold tabular-nums">
                  {formatReadableDate(summary.windowStart)} – {formatReadableDate(summary.windowEnd)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Daily average (7d):</span>
                <span className="font-semibold tabular-nums">
                  {formatMinutesDisplay(summary.totalMinutes / 7)} min/day
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Remaining to target:</span>
                <span className="font-semibold tabular-nums">
                  {formatMinutesDisplay(summary.remainingMinutes)} min
                </span>
              </div>
              {activeAdvisory && (
                <p className="border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-muted)]">
                  {activeAdvisory.message}
                </p>
              )}
            </div>
          )}

          {editingGoal && (
            <form onSubmit={handleGoalSubmit} className="mt-3 rounded-xl bg-[var(--bg-canvas)] p-3">
              <label htmlFor="quick-goal-input" className="block text-xs font-semibold">
                Weekly active minutes goal
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="quick-goal-input"
                  type="text"
                  inputMode="numeric"
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  className="min-h-10 w-full px-3 py-1.5 text-sm tabular-nums"
                />
                <button
                  type="submit"
                  className="min-h-10 shrink-0 rounded-xl bg-[var(--btn-primary-bg)] px-3.5 text-xs font-semibold text-[var(--btn-primary-text)]"
                >
                  Save
                </button>
              </div>
              {goalError && (
                <p className="mt-1 text-xs font-medium text-[var(--status-error)]">{goalError}</p>
              )}
            </form>
          )}

          <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg className="h-36 w-36 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="12"
                />
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  stroke="var(--accent-neon)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className="absolute text-center">
                <span className="block text-2xl font-extrabold tabular-nums">
                  {Math.round(summary.progressPercent)}%
                </span>
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  of {formatMinutesDisplay(summary.goalMinutes)}m
                </span>
              </div>
            </div>

            <dl className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-1">
              <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
                <dt className="text-xs font-medium text-[var(--text-muted)]">Weekly active minutes</dt>
                <dd className="mt-0.5 text-3xl font-black tabular-nums">
                  <AnimatedNumber value={summary.totalMinutes} decimals={Number.isInteger(summary.totalMinutes) ? 0 : 1} />{' '}
                  <span className="text-sm font-semibold">min</span>
                </dd>
              </div>
              <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
                <dt className="text-xs font-medium text-[var(--text-muted)]">Distinct active days</dt>
                <dd className="mt-0.5 text-3xl font-black tabular-nums">
                  <AnimatedNumber value={summary.activeDays} /> <span className="text-sm font-semibold">/ 7 days</span>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Category breakdown chart */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Minutes by activity type</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Total: {formatMinutesDisplay(summary.totalMinutes)} min across {summary.recordCount}{' '}
                {summary.recordCount === 1 ? 'session' : 'sessions'}
              </p>
            </div>
            {summary.categoryTotals.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTableAlt((v) => !v)}
                className="min-h-9 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
              >
                {showTableAlt ? 'Show chart' : 'View data table'}
              </button>
            )}
          </div>

          {summary.categoryTotals.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center">
              <p className="text-sm font-semibold">No activity logged in the last 7 days</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Log a session or start a timer to see your weekly breakdown.
              </p>
              <button
                type="button"
                onClick={onOpenLogModal}
                className="mt-3 min-h-10 rounded-xl bg-[var(--btn-primary-bg)] px-4 text-xs font-semibold text-[var(--btn-primary-text)]"
              >
                Log your first activity
              </button>
            </div>
          ) : showTableAlt ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="visually-hidden">Rolling 7-day minutes by activity type</caption>
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                    <th scope="col" className="py-2 pr-3 font-semibold">Activity</th>
                    <th scope="col" className="py-2 px-3 font-semibold">Sessions</th>
                    <th scope="col" className="py-2 pl-3 text-right font-semibold">Minutes</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.categoryTotals.map((cat) => (
                    <tr key={cat.typeId} className="border-b border-[var(--border-subtle)] last:border-0">
                      <td className="py-2 pr-3 font-medium">{cat.label}</td>
                      <td className="py-2 px-3 tabular-nums">{cat.count}</td>
                      <td className="py-2 pl-3 text-right font-semibold tabular-nums">
                        {formatMinutesDisplay(cat.minutes)} min
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-52 w-full" aria-label="Interactive bar chart of weekly minutes by activity type">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={summary.categoryTotals.map((c) => ({
                      typeId: c.typeId,
                      name: c.label,
                      minutes: Math.round(c.minutes * 10) / 10,
                    }))}
                    margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                  >
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                    <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                    <Tooltip
                      cursor={{ fill: 'var(--bg-elevated)', opacity: 0.5 }}
                      formatter={(val: number) => [`${val} min`, 'Duration']}
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        borderRadius: '0.75rem',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <Bar
                      dataKey="minutes"
                      radius={[6, 6, 0, 0]}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const clickedId = (entry as { typeId?: string })?.typeId;
                        if (clickedId) {
                          setSelectedTypeId((prev) => (prev === clickedId ? null : clickedId));
                        }
                      }}
                    >
                      {summary.categoryTotals.map((c) => (
                        <Cell
                          key={c.typeId}
                          fill={
                            selectedTypeId === c.typeId
                              ? 'var(--btn-primary-bg)'
                              : 'var(--accent-neon)'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Clickable category chips for keyboard & touch graph inspection */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[var(--text-muted)]">Tap a bar or pill for details:</span>
                {summary.categoryTotals.map((c) => (
                  <button
                    key={c.typeId}
                    type="button"
                    onClick={() =>
                      setSelectedTypeId((prev) => (prev === c.typeId ? null : c.typeId))
                    }
                    aria-pressed={selectedTypeId === c.typeId}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      selectedTypeId === c.typeId
                        ? 'border-[var(--btn-primary-bg)] bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {c.label} ({formatMinutesDisplay(c.minutes)}m)
                  </button>
                ))}
              </div>

              {selectedCategory && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold">{selectedCategory.label} — 7-day detail</p>
                    <button
                      type="button"
                      onClick={() => setSelectedTypeId(null)}
                      aria-label="Close activity detail"
                      className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface)]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 tabular-nums">
                    <div>
                      <span className="text-[var(--text-muted)]">Total:</span>{' '}
                      <strong>{formatMinutesDisplay(selectedCategory.minutes)} min</strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Share:</span>{' '}
                      <strong>
                        {summary.totalMinutes > 0
                          ? Math.round((selectedCategory.minutes / summary.totalMinutes) * 100)
                          : 0}
                        %
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)]">Avg energy:</span>{' '}
                      <strong>
                        {selectedCategoryAvgEnergy !== null
                          ? `${selectedCategoryAvgEnergy.toFixed(1)}/5`
                          : '—'}
                      </strong>
                    </div>
                  </div>
                  {selectedCategorySessions.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-[var(--border-subtle)] pt-2">
                      {selectedCategorySessions.slice(0, 3).map((s) => (
                        <li key={s.id} className="flex justify-between text-[var(--text-muted)] tabular-nums">
                          <span>{formatReadableDate(s.date)}</span>
                          <span>
                            {formatMinutesDisplay(s.durationSeconds / 60)} min · Energy {s.energy}/5
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Recent activities */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold">Recent activities</h2>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            Showing {recentActivities.length} of {activities.length}
          </span>
        </div>

        {recentActivities.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center">
            <p className="text-sm font-semibold">Your journal is empty</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Add a manual entry or start an indoor/outdoor timer to begin tracking.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {recentActivities.map((act) => {
              const meta = getActivityType(act.typeId);
              const mins = formatMinutesDisplay(act.durationSeconds / 60);
              return (
                <li key={act.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]">
                      <ActivityIcon typeId={act.typeId} />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">
                        {meta.label}{' '}
                        <span className="ml-1.5 rounded-md bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[11px] font-medium uppercase text-[var(--text-muted)]">
                          {act.source}
                        </span>
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {formatReadableDate(act.date)} · {mins} min · Energy {act.energy}/5
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {act.routeId && (
                      <button
                        type="button"
                        onClick={() => onReplayRoute(act)}
                        aria-label={`Replay route for ${meta.label} on ${act.date}`}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-[var(--accent-neon)] bg-[var(--bg-elevated)] px-2.5 text-xs font-bold text-[var(--btn-primary-bg)]"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Replay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditActivity(act)}
                      aria-label={`Edit ${meta.label} on ${act.date}`}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteActivity(act)}
                      aria-label={`Delete ${meta.label} on ${act.date}`}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--status-error)] hover:bg-[var(--status-error-bg)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
