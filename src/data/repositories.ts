import { getTodayLocalDate } from '../domain/dates';
import type { Activity, ExportPayload, Goal, Route, SessionDraft, Settings } from '../domain/types';
import { validateGoalMinutes, validateImportPayload } from '../domain/validation';
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_GOAL_MINUTES,
  DEFAULT_SETTINGS,
  getDb,
  liveDb,
} from './db';
import { buildDemoSeedData } from './demo';

export const PREF_STORAGE_KEY = 'pulse_preferences_v1';

export function readStoredPreferences(): Settings {
  try {
    const raw = localStorage.getItem(PREF_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      id: 'preferences',
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function writeStoredPreferences(settings: Settings): void {
  try {
    localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Graceful degradation if localStorage is unavailable
  }
}

export async function loadWorkspaceData(isDemo: boolean): Promise<{
  activities: Activity[];
  goal: Goal;
  draft: SessionDraft | null;
}> {
  const db = getDb(isDemo);
  if (isDemo) {
    const count = await db.activities.count();
    const goalRow = await db.goals.get('weekly');
    if (count === 0 && !goalRow) {
      await resetDemoWorkspace();
    }
  }

  const [activities, goalRow, drafts] = await Promise.all([
    db.activities.toArray(),
    db.goals.get('weekly'),
    db.drafts.orderBy('updatedAt').reverse().limit(1).toArray(),
  ]);

  const goal: Goal = goalRow
    ? { weeklyMinutes: goalRow.weeklyMinutes, updatedAt: goalRow.updatedAt }
    : { weeklyMinutes: DEFAULT_GOAL_MINUTES, updatedAt: Date.now() };

  return {
    activities,
    goal,
    draft: drafts[0] ?? null,
  };
}

export async function saveActivity(
  isDemo: boolean,
  activity: Activity,
  route?: Route,
): Promise<void> {
  const db = getDb(isDemo);
  await db.transaction('rw', db.activities, db.routes, async () => {
    await db.activities.put(activity);
    if (route) {
      await db.routes.put({ ...route, activityId: activity.id });
    }
  });
}

export async function deleteActivityAndRoute(isDemo: boolean, activityId: string): Promise<void> {
  const db = getDb(isDemo);
  await db.transaction('rw', db.activities, db.routes, async () => {
    const existing = await db.activities.get(activityId);
    await db.activities.delete(activityId);
    if (existing?.routeId) {
      await db.routes.delete(existing.routeId);
    }
    await db.routes.where('activityId').equals(activityId).delete();
  });
}

export async function getRouteById(isDemo: boolean, routeId: string): Promise<Route | undefined> {
  const db = getDb(isDemo);
  return db.routes.get(routeId);
}

export async function saveRoute(isDemo: boolean, route: Route): Promise<void> {
  const db = getDb(isDemo);
  await db.routes.put(route);
}

export async function deleteRoute(isDemo: boolean, routeId: string): Promise<void> {
  const db = getDb(isDemo);
  await db.routes.delete(routeId);
}

export async function saveGoal(isDemo: boolean, weeklyMinutes: number): Promise<Goal> {
  const err = validateGoalMinutes(weeklyMinutes);
  if (err) throw new Error(err);
  const db = getDb(isDemo);
  const goal: Goal = { weeklyMinutes, updatedAt: Date.now() };
  await db.goals.put({ id: 'weekly', ...goal });
  return goal;
}

export async function saveSessionDraft(isDemo: boolean, draft: SessionDraft): Promise<void> {
  const db = getDb(isDemo);
  await db.drafts.put(draft);
}

export async function clearSessionDraft(isDemo: boolean, draftId: string): Promise<void> {
  const db = getDb(isDemo);
  await db.drafts.delete(draftId);
}

export async function clearAllDrafts(isDemo: boolean): Promise<void> {
  const db = getDb(isDemo);
  await db.drafts.clear();
}

export async function resetDemoWorkspace(todayStr: string = getTodayLocalDate()): Promise<void> {
  const db = getDb(true);
  const seed = buildDemoSeedData(todayStr);
  await db.transaction('rw', db.activities, db.goals, db.routes, db.drafts, async () => {
    await Promise.all([
      db.activities.clear(),
      db.goals.clear(),
      db.routes.clear(),
      db.drafts.clear(),
    ]);
    await db.activities.bulkPut(seed.activities);
    await db.routes.bulkPut(seed.routes);
    await db.goals.put({
      id: 'weekly',
      weeklyMinutes: seed.goalMinutes,
      updatedAt: Date.now(),
    });
  });
}

export async function deleteAllWorkspaceData(isDemo: boolean): Promise<void> {
  const db = getDb(isDemo);
  await db.transaction('rw', db.activities, db.goals, db.routes, db.drafts, db.settings, async () => {
    await Promise.all([
      db.activities.clear(),
      db.goals.clear(),
      db.routes.clear(),
      db.drafts.clear(),
      db.settings.clear(),
    ]);
  });
  if (!isDemo) {
    // Also ensure liveDb goal is reset to default on next load
    await liveDb.goals.put({
      id: 'weekly',
      weeklyMinutes: DEFAULT_GOAL_MINUTES,
      updatedAt: Date.now(),
    });
  }
}

export async function buildExportJson(isDemo: boolean): Promise<string> {
  const db = getDb(isDemo);
  const [activities, goalRow] = await Promise.all([
    db.activities.toArray(),
    db.goals.get('weekly'),
  ]);
  // Never export routes/location data in submission JSON backup
  const sanitizedActivities = activities.map(({ routeId: _omit, ...rest }) => {
    void _omit;
    return rest;
  });
  const payload: ExportPayload = {
    app: 'PULSE',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: Date.now(),
    goal: goalRow
      ? { weeklyMinutes: goalRow.weeklyMinutes, updatedAt: goalRow.updatedAt }
      : { weeklyMinutes: DEFAULT_GOAL_MINUTES, updatedAt: Date.now() },
    activities: sanitizedActivities,
  };
  return JSON.stringify(payload, null, 2);
}

export async function importBackupJson(isDemo: boolean, rawJson: string): Promise<{ count: number }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON file.');
  }

  const check = validateImportPayload(parsed, CURRENT_SCHEMA_VERSION);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const db = getDb(isDemo);
  await db.transaction('rw', db.activities, db.goals, db.routes, db.drafts, async () => {
    await Promise.all([
      db.activities.clear(),
      db.routes.clear(),
      db.drafts.clear(),
    ]);
    await db.activities.bulkPut(check.payload.activities);
    await db.goals.put({ id: 'weekly', ...check.payload.goal });
  });

  return { count: check.payload.activities.length };
}
