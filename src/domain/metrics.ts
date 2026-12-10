import { getActivityType } from './catalog';
import { getPrior7DayWindow, getRolling7DayWindow, isValidLocalDate } from './dates';
import type {
  Activity,
  CategoryTotal,
  HistoryFilters,
  WeeklyComparison,
  WeeklySummary,
} from './types';

function isValidForSummary(a: Activity): boolean {
  return (
    isValidLocalDate(a.date) &&
    Number.isFinite(a.durationSeconds) &&
    a.durationSeconds > 0
  );
}

/**
 * Computes the rolling 7-day summary for [today - 6, today] inclusive.
 * Keeps full precision internally; rounds only at presentation.
 */
export function computeWeeklySummary(
  activities: readonly Activity[],
  goalMinutes: number,
  todayStr: string,
): WeeklySummary {
  const { start, end } = getRolling7DayWindow(todayStr);
  const safeGoal = Number.isFinite(goalMinutes) && goalMinutes > 0 ? goalMinutes : 150;

  let totalSeconds = 0;
  const activeDateSet = new Set<string>();
  const byType = new Map<string, { seconds: number; count: number }>();
  let recordCount = 0;

  for (const a of activities) {
    if (!isValidForSummary(a)) continue;
    if (a.date < start || a.date > end) continue;

    recordCount += 1;
    totalSeconds += a.durationSeconds;
    activeDateSet.add(a.date);

    const existing = byType.get(a.typeId);
    if (existing) {
      existing.seconds += a.durationSeconds;
      existing.count += 1;
    } else {
      byType.set(a.typeId, { seconds: a.durationSeconds, count: 1 });
    }
  }

  const totalMinutes = totalSeconds / 60;
  const progressPercent = (totalMinutes / safeGoal) * 100;
  const ringPercent = Math.min(100, Math.max(0, progressPercent));
  const remainingMinutes = Math.max(0, safeGoal - totalMinutes);

  const categoryTotals: CategoryTotal[] = Array.from(byType.entries())
    .map(([typeId, data]) => ({
      typeId,
      label: getActivityType(typeId).label,
      seconds: data.seconds,
      minutes: data.seconds / 60,
      count: data.count,
    }))
    .sort((a, b) => b.seconds - a.seconds);

  return {
    windowStart: start,
    windowEnd: end,
    totalSeconds,
    totalMinutes,
    activeDays: activeDateSet.size,
    goalMinutes: safeGoal,
    progressPercent,
    ringPercent,
    remainingMinutes,
    goalMet: totalMinutes >= safeGoal,
    categoryTotals,
    recordCount,
  };
}

/**
 * Compares the current rolling 7-day window [today-6, today] with
 * the preceding non-overlapping 7-day window [today-13, today-7].
 * Zero denominator returns percentChange: null (show absolute difference only).
 */
export function computeWeeklyComparison(
  activities: readonly Activity[],
  todayStr: string,
): WeeklyComparison {
  const current = getRolling7DayWindow(todayStr);
  const previous = getPrior7DayWindow(todayStr);

  let currentSeconds = 0;
  let previousSeconds = 0;
  const currentDays = new Set<string>();
  const previousDays = new Set<string>();

  for (const a of activities) {
    if (!isValidForSummary(a)) continue;
    if (a.date >= current.start && a.date <= current.end) {
      currentSeconds += a.durationSeconds;
      currentDays.add(a.date);
    } else if (a.date >= previous.start && a.date <= previous.end) {
      previousSeconds += a.durationSeconds;
      previousDays.add(a.date);
    }
  }

  const currentMinutes = currentSeconds / 60;
  const previousMinutes = previousSeconds / 60;
  const absoluteDiffMinutes = currentMinutes - previousMinutes;
  const percentChange =
    previousMinutes > 0
      ? ((currentMinutes - previousMinutes) / previousMinutes) * 100
      : null;

  return {
    currentMinutes,
    previousMinutes,
    absoluteDiffMinutes,
    percentChange,
    currentActiveDays: currentDays.size,
    previousActiveDays: previousDays.size,
  };
}

/**
 * Sorts activities newest date first, then creation time descending.
 */
export function sortActivitiesNewestFirst(activities: readonly Activity[]): Activity[] {
  return [...activities].sort((a, b) => {
    if (a.date !== b.date) return a.date > b.date ? -1 : 1;
    return b.createdAt - a.createdAt;
  });
}

/**
 * Filters activities by type, inclusive date range, and note/type search query.
 * Does not mutate global records or affect dashboard aggregates.
 */
export function filterActivities(
  activities: readonly Activity[],
  filters: HistoryFilters,
): Activity[] {
  const q = filters.query.trim().toLowerCase();
  return sortActivitiesNewestFirst(activities).filter((a) => {
    if (filters.typeId !== 'all' && a.typeId !== filters.typeId) {
      return false;
    }
    if (filters.fromDate && a.date < filters.fromDate) {
      return false;
    }
    if (filters.toDate && a.date > filters.toDate) {
      return false;
    }
    if (q) {
      const label = getActivityType(a.typeId).label.toLowerCase();
      const note = (a.note ?? '').toLowerCase();
      if (!label.includes(q) && !note.includes(q)) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Groups activities by local calendar date for the 28-day heatmap.
 */
export function computeDailyMinutesMap(activities: readonly Activity[]): Map<string, { minutes: number; count: number }> {
  const map = new Map<string, { minutes: number; count: number }>();
  for (const a of activities) {
    if (!isValidForSummary(a)) continue;
    const prev = map.get(a.date);
    const mins = a.durationSeconds / 60;
    if (prev) {
      prev.minutes += mins;
      prev.count += 1;
    } else {
      map.set(a.date, { minutes: mins, count: 1 });
    }
  }
  return map;
}

export function formatMinutesDisplay(minutes: number): string {
  if (!Number.isFinite(minutes)) return '0';
  const rounded = Math.round(minutes * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}
