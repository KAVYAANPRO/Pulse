import { calendarDaysDiff, formatReadableDate, isValidLocalDate } from './dates';
import { formatMinutesDisplay } from './metrics';
import type { Activity, GoalAlert, InactivityAlert } from './types';

export const INACTIVITY_THRESHOLD_DAYS = 3;

/**
 * Evaluates inactivity across ALL recorded activities (never filtered history).
 * Three days means calendar date difference today - latestValidDate >= 3.
 */
export function computeInactivityAlert(
  activities: readonly Activity[],
  todayStr: string,
): InactivityAlert {
  let latestDate: string | null = null;

  for (const a of activities) {
    if (!isValidLocalDate(a.date)) continue;
    if (!Number.isFinite(a.durationSeconds) || a.durationSeconds <= 0) continue;
    if (a.date > todayStr) continue;
    if (!latestDate || a.date > latestDate) {
      latestDate = a.date;
    }
  }

  if (!latestDate) {
    return {
      status: 'no-history',
      daysSinceLast: null,
      latestDate: null,
      message: 'No activities logged yet. Log your first session whenever you are ready.',
    };
  }

  const diffDays = calendarDaysDiff(todayStr, latestDate);

  if (diffDays >= INACTIVITY_THRESHOLD_DAYS) {
    return {
      status: 'inactive',
      daysSinceLast: diffDays,
      latestDate,
      message: `Last logged activity was ${diffDays} days ago (${formatReadableDate(latestDate)}). A short walk or stretch counts whenever it fits your schedule.`,
    };
  }

  return {
    status: 'active',
    daysSinceLast: diffDays,
    latestDate,
    message:
      diffDays === 0
        ? `Activity logged today (${formatReadableDate(latestDate)}).`
        : `Most recent activity logged ${diffDays === 1 ? 'yesterday' : `${diffDays} days ago`} (${formatReadableDate(latestDate)}).`,
  };
}

/**
 * Evaluates remaining weekly active minutes against the user's goal.
 * Neutral tone whether goal is met or minutes remain.
 */
export function computeGoalAlert(
  totalMinutes: number,
  goalMinutes: number,
): GoalAlert {
  const safeGoal = Number.isFinite(goalMinutes) && goalMinutes > 0 ? goalMinutes : 150;
  const safeTotal = Number.isFinite(totalMinutes) && totalMinutes >= 0 ? totalMinutes : 0;
  const remaining = Math.max(0, safeGoal - safeTotal);

  if (remaining <= 0) {
    return {
      status: 'goal-met',
      remainingMinutes: 0,
      goalMinutes: safeGoal,
      totalMinutes: safeTotal,
      message: `Weekly target of ${formatMinutesDisplay(safeGoal)} min reached (${formatMinutesDisplay(safeTotal)} min logged).`,
    };
  }

  return {
    status: 'remaining',
    remainingMinutes: remaining,
    goalMinutes: safeGoal,
    totalMinutes: safeTotal,
    message: `${formatMinutesDisplay(remaining)} min remaining to reach your ${formatMinutesDisplay(safeGoal)} min weekly target.`,
  };
}
