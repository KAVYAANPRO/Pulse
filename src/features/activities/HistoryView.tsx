import { useMemo, useState } from 'react';
import { Edit3, FilterX, Play, Search, Trash2 } from 'lucide-react';
import { ActivityIcon } from '../../components/ActivityIcon';
import { ACTIVITY_CATALOG, getActivityType } from '../../domain/catalog';
import { formatReadableDate } from '../../domain/dates';
import { filterActivities, formatMinutesDisplay } from '../../domain/metrics';
import { formatDistance } from '../../domain/routeMath';
import type { Activity, HistoryFilters, UnitSystem } from '../../domain/types';
import { validateDateRange } from '../../domain/validation';

interface HistoryViewProps {
  activities: Activity[];
  units: UnitSystem;
  onReplayRoute: (activity: Activity) => void;
  onEditActivity: (activity: Activity) => void;
  onDeleteActivity: (activity: Activity) => void;
  onOpenLogModal: () => void;
}

const DEFAULT_FILTERS: HistoryFilters = {
  typeId: 'all',
  fromDate: '',
  toDate: '',
  query: '',
};

export function HistoryView({
  activities,
  units,
  onReplayRoute,
  onEditActivity,
  onDeleteActivity,
  onOpenLogModal,
}: HistoryViewProps) {
  const [filters, setFilters] = useState<HistoryFilters>(DEFAULT_FILTERS);

  const dateRangeError = useMemo(
    () => validateDateRange(filters.fromDate, filters.toDate),
    [filters.fromDate, filters.toDate],
  );

  const filtered = useMemo(() => {
    if (dateRangeError) return [];
    return filterActivities(activities, filters);
  }, [activities, filters, dateRangeError]);

  const hasActiveFilters =
    filters.typeId !== 'all' ||
    filters.fromDate !== '' ||
    filters.toDate !== '' ||
    filters.query.trim() !== '';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Activity history</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Newest date first. Filters here do not alter your global weekly summary.
          </p>
        </div>
        <span className="text-sm font-semibold text-[var(--text-muted)] tabular-nums">
          {filtered.length} of {activities.length} {activities.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      {/* Filter bar */}
      <search className="block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="hist-search" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Search notes or activity
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                id="hist-search"
                type="search"
                value={filters.query}
                onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                placeholder="e.g. lecture, walk"
                className="min-h-11 w-full py-2 pl-9 pr-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="hist-type" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Activity type
            </label>
            <select
              id="hist-type"
              value={filters.typeId}
              onChange={(e) => setFilters((f) => ({ ...f, typeId: e.target.value }))}
              className="min-h-11 w-full px-3 py-2 text-sm"
            >
              <option value="all">All activities</option>
              {ACTIVITY_CATALOG.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hist-from" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              From date
            </label>
            <input
              id="hist-from"
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
              aria-invalid={Boolean(dateRangeError)}
              className="min-h-11 w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="hist-to" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              To date
            </label>
            <input
              id="hist-to"
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
              aria-invalid={Boolean(dateRangeError)}
              className="min-h-11 w-full px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {dateRangeError ? (
            <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
              {dateRangeError}
            </p>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              Inclusive date range
            </span>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => setFilters(DEFAULT_FILTERS)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
            >
              <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          )}
        </div>
      </search>

      {/* Results */}
      {activities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-base font-bold">No activities recorded yet</p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Log an activity manually or use the workout timer to start your journal.
          </p>
          <button
            type="button"
            onClick={onOpenLogModal}
            className="mt-4 min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--btn-primary-text)]"
          >
            Log activity
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-base font-bold">No matching activities</p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {dateRangeError
              ? 'Fix the date range above to view matching entries.'
              : 'Try adjusting your search or clearing filters.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <ul className="space-y-3 md:hidden">
            {filtered.map((act) => {
              const meta = getActivityType(act.typeId);
              const mins = formatMinutesDisplay(act.durationSeconds / 60);
              return (
                <li
                  key={act.id}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]">
                        <ActivityIcon typeId={act.typeId} />
                      </span>
                      <div>
                        <p className="font-bold">{meta.label}</p>
                        <p className="text-xs text-[var(--text-muted)] tabular-nums">
                          {formatReadableDate(act.date)} · {mins} min · Energy {act.energy}/5
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-semibold uppercase text-[var(--text-muted)]">
                      {act.source}
                    </span>
                  </div>

                  {(act.distanceM !== undefined || act.steps !== undefined) && (
                    <p className="mt-2 text-xs text-[var(--text-muted)] tabular-nums">
                      {act.distanceM !== undefined && `Distance: ${formatDistance(act.distanceM, units)}`}
                      {act.distanceM !== undefined && act.steps !== undefined && ' · '}
                      {act.steps !== undefined &&
                        `Steps: ${act.steps.toLocaleString()} (${act.stepsSource ?? 'manual'})`}
                    </p>
                  )}

                  {act.note && (
                    <p className="mt-2 text-sm text-[var(--text-primary)]">{act.note}</p>
                  )}

                  <div className="mt-3 flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {act.routeId && (
                      <button
                        type="button"
                        onClick={() => onReplayRoute(act)}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--accent-neon)] bg-[var(--bg-elevated)] px-3 text-xs font-bold text-[var(--btn-primary-bg)]"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Replay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditActivity(act)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteActivity(act)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] md:block">
            <table className="w-full text-left text-sm">
              <caption className="visually-hidden">Recorded activities</caption>
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs uppercase tracking-wide text-[var(--text-muted)]">
                  <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Activity</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Duration</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Energy</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Details</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((act) => {
                  const meta = getActivityType(act.typeId);
                  const mins = formatMinutesDisplay(act.durationSeconds / 60);
                  return (
                    <tr key={act.id} className="hover:bg-[var(--bg-canvas)]">
                      <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums">
                        {formatReadableDate(act.date)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]">
                            <ActivityIcon typeId={act.typeId} className="h-4 w-4" />
                          </span>
                          <span className="font-semibold">{meta.label}</span>
                          <span className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                            {act.source}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">
                        {mins} min
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                        {act.energy} / 5
                      </td>
                      <td className="max-w-xs px-4 py-3 text-xs text-[var(--text-muted)]">
                        {act.note && <p className="truncate text-[var(--text-primary)]">{act.note}</p>}
                        {act.distanceM !== undefined && (
                          <span className="tabular-nums">{formatDistance(act.distanceM, units)}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {act.routeId && (
                            <button
                              type="button"
                              onClick={() => onReplayRoute(act)}
                              aria-label={`Replay route for ${meta.label} on ${act.date}`}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--accent-neon)] bg-[var(--bg-elevated)] px-2.5 text-xs font-bold text-[var(--btn-primary-bg)]"
                            >
                              <Play className="h-3.5 w-3.5" aria-hidden="true" />
                              Replay
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditActivity(act)}
                            aria-label={`Edit ${meta.label} on ${act.date}`}
                            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]"
                          >
                            <Edit3 className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteActivity(act)}
                            aria-label={`Delete ${meta.label} on ${act.date}`}
                            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--status-error)] hover:bg-[var(--status-error-bg)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
