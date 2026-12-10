export type ActivitySource = 'manual' | 'timer' | 'gps' | 'demo';
export type EnergyRating = 1 | 2 | 3 | 4 | 5;
export type ThemePreference = 'system' | 'light' | 'dark';
export type UnitSystem = 'metric' | 'imperial';

export type ActivityCategory = 'outdoor' | 'indoor' | 'other';
export type RecordingCapability = 'gps-optional' | 'timer' | 'manual-only';

export interface ActivityType {
  id: string;
  label: string;
  category: ActivityCategory;
  capability: RecordingCapability;
  supportsPace: boolean;
  supportsSteps: boolean;
  supportsManualDistance: boolean;
  limitNote?: string;
}

export interface Activity {
  id: string;
  date: string; // local YYYY-MM-DD
  typeId: string;
  durationSeconds: number;
  energy: EnergyRating;
  note?: string;
  source: ActivitySource;
  createdAt: number;
  updatedAt: number;
  distanceM?: number;
  steps?: number;
  stepsSource?: 'manual' | 'estimated';
  routeId?: string;
  activeSeconds?: number;
  elapsedSeconds?: number;
}

export interface Goal {
  weeklyMinutes: number;
  updatedAt: number;
}

export interface RoutePoint {
  lat: number;
  lon: number;
  timestamp: number;
  accuracyM: number;
  speedMps?: number;
}

export interface Route {
  id: string;
  activityId?: string;
  segments: RoutePoint[][];
  source: 'gps' | 'demo';
}

export type SessionState =
  | 'idle'
  | 'setup'
  | 'recording'
  | 'paused'
  | 'interrupted'
  | 'review';

export interface SessionDraft {
  id: string;
  typeId: string;
  state: Exclude<SessionState, 'idle' | 'setup'>;
  startedAt: number;
  sessionDate: string; // local YYYY-MM-DD captured at start
  activeAccumulatedMs: number;
  segmentStartedAt?: number;
  routeId?: string;
  mode: 'timer' | 'gps' | 'demo';
  interruptionReason?: string;
  updatedAt: number;
}

export interface Settings {
  id: 'preferences';
  theme: ThemePreference;
  units: UnitSystem;
  schemaVersion: number;
  demo: boolean;
  studyBreakEnabled: boolean;
  studyBreakIntervalMin: number;
  gpsLabEnabled: boolean;
  mapTilesOptIn: boolean;
  displayName?: string;
  age?: number;
  profilePrompted?: boolean;
}

export interface HistoryFilters {
  typeId: string; // 'all' or specific typeId
  fromDate: string;
  toDate: string;
  query: string;
}

export interface CategoryTotal {
  typeId: string;
  label: string;
  seconds: number;
  minutes: number;
  count: number;
}

export interface WeeklySummary {
  windowStart: string;
  windowEnd: string;
  totalSeconds: number;
  totalMinutes: number;
  activeDays: number;
  goalMinutes: number;
  progressPercent: number;
  ringPercent: number;
  remainingMinutes: number;
  goalMet: boolean;
  categoryTotals: CategoryTotal[];
  recordCount: number;
}

export interface InactivityAlert {
  status: 'no-history' | 'inactive' | 'active';
  daysSinceLast: number | null;
  latestDate: string | null;
  message: string;
}

export interface GoalAlert {
  status: 'goal-met' | 'remaining';
  remainingMinutes: number;
  goalMinutes: number;
  totalMinutes: number;
  message: string;
}

export interface EnergyTypeStat {
  typeId: string;
  label: string;
  meanEnergy: number;
  count: number;
  eligibleForComparison: boolean;
}

export interface EnergyLensResult {
  overallMean: number | null;
  totalCount: number;
  byType: EnergyTypeStat[];
  comparableTypes: EnergyTypeStat[];
  currentWeekMean: number | null;
  previousWeekMean: number | null;
  trendDelta: number | null;
}

export interface WeeklyComparison {
  currentMinutes: number;
  previousMinutes: number;
  absoluteDiffMinutes: number;
  percentChange: number | null;
  currentActiveDays: number;
  previousActiveDays: number;
}

export interface ExportPayload {
  app: 'PULSE';
  schemaVersion: number;
  exportedAt: number;
  goal: Goal;
  activities: Activity[];
}
