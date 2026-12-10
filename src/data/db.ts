import Dexie, { type Table } from 'dexie';
import type { Activity, Goal, Route, SessionDraft, Settings } from '../domain/types';

export const CURRENT_SCHEMA_VERSION = 1;

export interface GoalRecord extends Goal {
  id: 'weekly';
}

export class PulseDatabase extends Dexie {
  activities!: Table<Activity, string>;
  goals!: Table<GoalRecord, string>;
  routes!: Table<Route, string>;
  drafts!: Table<SessionDraft, string>;
  settings!: Table<Settings, string>;

  constructor(name: string) {
    super(name);
    this.version(CURRENT_SCHEMA_VERSION).stores({
      activities: 'id, date, typeId, createdAt, routeId',
      goals: 'id',
      routes: 'id, activityId',
      drafts: 'id, updatedAt',
      settings: 'id',
    });
  }
}

export const liveDb = new PulseDatabase('pulse_live_v1');
export const demoDb = new PulseDatabase('pulse_demo_v1');

export function getDb(isDemo: boolean): PulseDatabase {
  return isDemo ? demoDb : liveDb;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'preferences',
  theme: 'system',
  units: 'metric',
  schemaVersion: CURRENT_SCHEMA_VERSION,
  demo: false,
  studyBreakEnabled: false,
  studyBreakIntervalMin: 50,
  gpsLabEnabled: false,
  mapTilesOptIn: Boolean(import.meta.env.VITE_MAPS_API_KEY),
  profilePrompted: false,
};

export const DEFAULT_GOAL_MINUTES = 150;
