import { ACTIVITY_MAP } from './catalog';
import { getTodayLocalDate, isValidLocalDate } from './dates';
import type { Activity, EnergyRating, ExportPayload, Goal } from './types';

export const MAX_NOTE_LENGTH = 240;
export const MAX_DURATION_SECONDS = 86_400; // 24 hours per entry

export interface ValidationErrors {
  date?: string;
  typeId?: string;
  minutes?: string;
  energy?: string;
  note?: string;
  distanceKm?: string;
  steps?: string;
  general?: string;
}

export interface ActivityFormInput {
  date: string;
  typeId: string;
  minutes: number;
  energy: number;
  note?: string;
  distanceM?: number;
  steps?: number;
}

export function validateActivityInput(
  input: ActivityFormInput,
  todayStr: string = getTodayLocalDate(),
): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!input.date || !isValidLocalDate(input.date)) {
    errors.date = 'Enter a valid calendar date (YYYY-MM-DD).';
  } else if (input.date > todayStr) {
    errors.date = 'Future dates are not allowed.';
  }

  if (!input.typeId || !ACTIVITY_MAP.has(input.typeId)) {
    errors.typeId = 'Select a valid activity type.';
  }

  const durationSeconds = input.minutes * 60;
  if (!Number.isFinite(input.minutes) || input.minutes <= 0) {
    errors.minutes = 'Duration must be greater than 0 minutes.';
  } else if (durationSeconds > MAX_DURATION_SECONDS) {
    errors.minutes = 'Duration cannot exceed 1,440 minutes (24 hours) per entry.';
  }

  if (!Number.isInteger(input.energy) || input.energy < 1 || input.energy > 5) {
    errors.energy = 'Select an energy rating from 1 to 5.';
  }

  if (input.note !== undefined && input.note.trim().length > MAX_NOTE_LENGTH) {
    errors.note = `Note must be ${MAX_NOTE_LENGTH} characters or fewer.`;
  }

  if (input.distanceM !== undefined) {
    if (!Number.isFinite(input.distanceM) || input.distanceM < 0) {
      errors.distanceKm = 'Distance must be 0 or greater.';
    }
  }

  if (input.steps !== undefined) {
    if (!Number.isFinite(input.steps) || input.steps < 0 || !Number.isInteger(input.steps)) {
      errors.steps = 'Steps must be a whole number 0 or greater.';
    }
  }

  return errors;
}

export function hasValidationErrors(errors: ValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function validateGoalMinutes(minutes: number): string | null {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return 'Weekly goal must be greater than 0 minutes.';
  }
  if (minutes > 10_080) {
    return 'Weekly goal cannot exceed 10,080 minutes (total minutes in a week).';
  }
  return null;
}

export function validateDateRange(fromDate: string, toDate: string): string | null {
  if (fromDate && !isValidLocalDate(fromDate)) {
    return 'Start date is not a valid calendar date.';
  }
  if (toDate && !isValidLocalDate(toDate)) {
    return 'End date is not a valid calendar date.';
  }
  if (fromDate && toDate && fromDate > toDate) {
    return 'Start date cannot be after end date.';
  }
  return null;
}

export function isValidActivityRecord(record: unknown): record is Activity {
  if (!record || typeof record !== 'object') return false;
  const r = record as Record<string, unknown>;
  if (typeof r.id !== 'string' || r.id.trim().length === 0) return false;
  if (typeof r.date !== 'string' || !isValidLocalDate(r.date)) return false;
  if (typeof r.typeId !== 'string' || r.typeId.trim().length === 0) return false;
  if (
    typeof r.durationSeconds !== 'number' ||
    !Number.isFinite(r.durationSeconds) ||
    r.durationSeconds <= 0 ||
    r.durationSeconds > MAX_DURATION_SECONDS
  ) {
    return false;
  }
  if (typeof r.energy !== 'number' || !Number.isInteger(r.energy) || r.energy < 1 || r.energy > 5) {
    return false;
  }
  if (r.note !== undefined && (typeof r.note !== 'string' || r.note.length > MAX_NOTE_LENGTH)) {
    return false;
  }
  if (r.source !== 'manual' && r.source !== 'timer' && r.source !== 'gps' && r.source !== 'demo') {
    return false;
  }
  if (typeof r.createdAt !== 'number' || !Number.isFinite(r.createdAt)) return false;
  if (typeof r.updatedAt !== 'number' || !Number.isFinite(r.updatedAt)) return false;
  if (r.distanceM !== undefined && (typeof r.distanceM !== 'number' || !Number.isFinite(r.distanceM) || r.distanceM < 0)) {
    return false;
  }
  if (r.steps !== undefined && (typeof r.steps !== 'number' || !Number.isFinite(r.steps) || r.steps < 0)) {
    return false;
  }
  return true;
}

export function validateImportPayload(
  raw: unknown,
  supportedSchemaVersion: number,
): { ok: true; payload: ExportPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Import file must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'PULSE') {
    return { ok: false, error: 'Unrecognized backup format (missing app: "PULSE").' };
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion !== supportedSchemaVersion) {
    return {
      ok: false,
      error: `Unsupported backup schema version (${String(obj.schemaVersion)}). Expected ${supportedSchemaVersion}.`,
    };
  }
  if (!obj.goal || typeof obj.goal !== 'object') {
    return { ok: false, error: 'Backup is missing goal settings.' };
  }
  const goalObj = obj.goal as Record<string, unknown>;
  if (
    typeof goalObj.weeklyMinutes !== 'number' ||
    validateGoalMinutes(goalObj.weeklyMinutes) !== null
  ) {
    return { ok: false, error: 'Backup contains an invalid weekly goal.' };
  }
  if (!Array.isArray(obj.activities)) {
    return { ok: false, error: 'Backup is missing activities array.' };
  }

  const seenIds = new Set<string>();
  const validActivities: Activity[] = [];
  for (const item of obj.activities) {
    if (!isValidActivityRecord(item)) {
      return { ok: false, error: 'Backup contains an invalid activity record.' };
    }
    if (seenIds.has(item.id)) {
      return { ok: false, error: `Backup contains duplicate activity ID: ${item.id}` };
    }
    seenIds.add(item.id);
    // Strip routeId on import so no orphaned route references remain
    const { routeId: _omitted, ...rest } = item;
    void _omitted;
    validActivities.push({
      ...rest,
      energy: item.energy as EnergyRating,
    });
  }

  const goal: Goal = {
    weeklyMinutes: goalObj.weeklyMinutes,
    updatedAt: typeof goalObj.updatedAt === 'number' && Number.isFinite(goalObj.updatedAt) ? goalObj.updatedAt : Date.now(),
  };

  return {
    ok: true,
    payload: {
      app: 'PULSE',
      schemaVersion: supportedSchemaVersion,
      exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : Date.now(),
      goal,
      activities: validActivities,
    },
  };
}

export function isValidCoordinate(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}
