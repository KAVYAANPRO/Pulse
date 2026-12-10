import { addCalendarDays, calendarDaysDiff, formatReadableDate, parseLocalDate } from './dates';

export type WrapPeriod = 'weekly' | 'monthly' | 'yearly';

export interface WrapAvailability {
  period: WrapPeriod;
  unlocked: boolean;
  daysLeft: number; // remaining days in the 4-day window (1..4) when unlocked
  nextUnlockDate: string;
  statusLabel: string;
}

const WINDOW_DAYS = 4; // Available for 4 days (day 0..3 inclusive, locked on day 4+)

function getLastDayOfMonth(year: number, month1Based: number): string {
  // Day 0 of next month is last day of current month
  const d = new Date(year, month1Based, 0);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Evaluates 4-day availability windows for PULSE Wrapped:
 * - Weekly: unlocks every Sunday, available Sun–Wed (4 days), locked Thu–Sat.
 * - Monthly: unlocks on the last day of the month, available for 4 days.
 * - Yearly: unlocks on Dec 31, available Dec 31 – Jan 3 (4 days).
 */
export function getWrapAvailability(todayStr: string): Record<WrapPeriod, WrapAvailability> {
  const today = parseLocalDate(todayStr);
  if (!today) {
    throw new Error(`Invalid date: ${todayStr}`);
  }

  // 1. Weekly (Sunday = getDay() 0)
  const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  const weeklyUnlocked = dayOfWeek >= 0 && dayOfWeek < WINDOW_DAYS;
  const weeklyDaysLeft = weeklyUnlocked ? WINDOW_DAYS - dayOfWeek : 0;
  const nextSunday = dayOfWeek === 0 ? todayStr : addCalendarDays(todayStr, 7 - dayOfWeek);

  // 2. Monthly (last day of previous month OR last day of current month)
  const year = today.getFullYear();
  const month = today.getMonth() + 1; // 1..12
  const currentMonthEnd = getLastDayOfMonth(year, month);
  const prevMonthYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevMonthEnd = getLastDayOfMonth(prevMonthYear, prevMonth);

  const diffFromCurrentEnd = calendarDaysDiff(todayStr, currentMonthEnd); // 0 if today IS month end
  const diffFromPrevEnd = calendarDaysDiff(todayStr, prevMonthEnd); // 1..3 on 1st..3rd of month

  let monthlyUnlocked = false;
  let monthlyDaysLeft = 0;
  if (diffFromCurrentEnd === 0) {
    monthlyUnlocked = true;
    monthlyDaysLeft = WINDOW_DAYS;
  } else if (diffFromPrevEnd >= 0 && diffFromPrevEnd < WINDOW_DAYS) {
    monthlyUnlocked = true;
    monthlyDaysLeft = WINDOW_DAYS - diffFromPrevEnd;
  }

  // 3. Yearly (Dec 31 of current year OR Dec 31 of previous year)
  const thisDec31 = `${year}-12-31`;
  const prevDec31 = `${year - 1}-12-31`;
  const diffThisDec31 = calendarDaysDiff(todayStr, thisDec31);
  const diffPrevDec31 = calendarDaysDiff(todayStr, prevDec31);

  let yearlyUnlocked = false;
  let yearlyDaysLeft = 0;
  if (diffThisDec31 === 0) {
    yearlyUnlocked = true;
    yearlyDaysLeft = WINDOW_DAYS;
  } else if (diffPrevDec31 >= 0 && diffPrevDec31 < WINDOW_DAYS) {
    yearlyUnlocked = true;
    yearlyDaysLeft = WINDOW_DAYS - diffPrevDec31;
  }

  return {
    weekly: {
      period: 'weekly',
      unlocked: weeklyUnlocked,
      daysLeft: weeklyDaysLeft,
      nextUnlockDate: nextSunday,
      statusLabel: weeklyUnlocked
        ? `Live now · ${weeklyDaysLeft} ${weeklyDaysLeft === 1 ? 'day' : 'days'} left`
        : `Unlocks Sunday (${formatReadableDate(nextSunday)})`,
    },
    monthly: {
      period: 'monthly',
      unlocked: monthlyUnlocked,
      daysLeft: monthlyDaysLeft,
      nextUnlockDate: currentMonthEnd,
      statusLabel: monthlyUnlocked
        ? `Live now · ${monthlyDaysLeft} ${monthlyDaysLeft === 1 ? 'day' : 'days'} left`
        : `Unlocks ${formatReadableDate(currentMonthEnd)}`,
    },
    yearly: {
      period: 'yearly',
      unlocked: yearlyUnlocked,
      daysLeft: yearlyDaysLeft,
      nextUnlockDate: thisDec31,
      statusLabel: yearlyUnlocked
        ? `Live now · ${yearlyDaysLeft} ${yearlyDaysLeft === 1 ? 'day' : 'days'} left`
        : `Unlocks ${formatReadableDate(thisDec31)}`,
    },
  };
}

export function hasAnyLiveWrap(todayStr: string): boolean {
  const avail = getWrapAvailability(todayStr);
  return avail.weekly.unlocked || avail.monthly.unlocked || avail.yearly.unlocked;
}
