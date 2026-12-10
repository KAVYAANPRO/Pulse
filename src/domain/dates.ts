const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a local Date into YYYY-MM-DD using local calendar fields.
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's local calendar date (YYYY-MM-DD).
 */
export function getTodayLocalDate(now: Date = new Date()): string {
  return formatLocalDate(now);
}

/**
 * Parses a YYYY-MM-DD string into a local midnight Date, or null if invalid.
 * Performs calendar roundtrip verification to reject impossible dates (e.g. Feb 30).
 */
export function parseLocalDate(dateStr: string): Date | null {
  const match = DATE_RE.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const d = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function isValidLocalDate(dateStr: string): boolean {
  return parseLocalDate(dateStr) !== null;
}

/**
 * Adds a signed number of calendar days using Date.setDate (DST-safe calendar arithmetic).
 */
export function addCalendarDays(dateStr: string, deltaDays: number): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) {
    throw new Error(`Invalid local date: ${dateStr}`);
  }
  parsed.setDate(parsed.getDate() + deltaDays);
  return formatLocalDate(parsed);
}

/**
 * Computes signed calendar day difference (laterDate - earlierDate) in whole days.
 * Uses UTC midnight of the calendar components so DST transitions never cause off-by-one errors.
 */
export function calendarDaysDiff(laterDateStr: string, earlierDateStr: string): number {
  const later = parseLocalDate(laterDateStr);
  const earlier = parseLocalDate(earlierDateStr);
  if (!later || !earlier) {
    throw new Error('Invalid date comparison');
  }
  const laterUtc = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate());
  const earlierUtc = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
  return Math.round((laterUtc - earlierUtc) / 86_400_000);
}

/**
 * Returns the inclusive 7-day rolling window ending on todayLocalDate: [today - 6, today].
 */
export function getRolling7DayWindow(todayStr: string): { start: string; end: string; dates: string[] } {
  const start = addCalendarDays(todayStr, -6);
  const dates: string[] = [];
  for (let i = -6; i <= 0; i++) {
    dates.push(addCalendarDays(todayStr, i));
  }
  return { start, end: todayStr, dates };
}

/**
 * Returns the preceding non-overlapping 7-day window: [today - 13, today - 7].
 */
export function getPrior7DayWindow(todayStr: string): { start: string; end: string } {
  return {
    start: addCalendarDays(todayStr, -13),
    end: addCalendarDays(todayStr, -7),
  };
}

/**
 * Returns the last 28 local calendar dates ending on todayStr, oldest first.
 */
export function getLast28Dates(todayStr: string): string[] {
  const dates: string[] = [];
  for (let i = -27; i <= 0; i++) {
    dates.push(addCalendarDays(todayStr, i));
  }
  return dates;
}

export function formatReadableDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  if (!d) return dateStr;
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  if (!d) return dateStr;
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
