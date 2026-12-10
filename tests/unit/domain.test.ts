import { describe, expect, it } from 'vitest';
import { computeGoalAlert, computeInactivityAlert } from '../../src/domain/alerts';
import { addCalendarDays, calendarDaysDiff, isValidLocalDate } from '../../src/domain/dates';
import { computeEnergyLens } from '../../src/domain/energy';
import { getWrapAvailability } from '../../src/domain/wrappedSchedule';
import {
  computeWeeklyComparison,
  computeWeeklySummary,
  filterActivities,
} from '../../src/domain/metrics';
import {
  computeAverageSpeedMps,
  computePaceMinPerKm,
  computeRouteDistanceMeters,
  evaluateRoutePoint,
  haversineMeters,
} from '../../src/domain/routeMath';
import type { Activity, RoutePoint } from '../../src/domain/types';
import {
  hasValidationErrors,
  validateActivityInput,
  validateDateRange,
  validateGoalMinutes,
} from '../../src/domain/validation';
import {
  createSessionDraft,
  finishSessionDraft,
  getActiveMs,
  interruptSessionDraft,
  pauseSessionDraft,
  resumeSessionDraft,
} from '../../src/recording/sessionMachine';

function makeFixture(): Activity[] {
  return [
    {
      id: 'a1',
      date: '2026-12-03',
      typeId: 'walking',
      durationSeconds: 60 * 60,
      energy: 3,
      source: 'manual',
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 'a2',
      date: '2026-12-04',
      typeId: 'walking',
      durationSeconds: 20 * 60,
      energy: 4,
      source: 'manual',
      createdAt: 2,
      updatedAt: 2,
    },
    {
      id: 'a3',
      date: '2026-12-08',
      typeId: 'outdoor-cycling',
      durationSeconds: 30 * 60,
      energy: 3,
      source: 'manual',
      createdAt: 3,
      updatedAt: 3,
    },
    {
      id: 'a4',
      date: '2026-12-08',
      typeId: 'walking',
      durationSeconds: 15 * 60,
      energy: 5,
      source: 'manual',
      createdAt: 4,
      updatedAt: 4,
    },
    {
      id: 'a5',
      date: '2026-12-10',
      typeId: 'circuit-training',
      durationSeconds: 25 * 60,
      energy: 4,
      source: 'manual',
      createdAt: 5,
      updatedAt: 5,
    },
  ];
}

describe('Deterministic specification fixture (2026-12-10)', () => {
  it('computes rolling 7-day totals, active days, category totals, progress, and alerts', () => {
    const fixture = makeFixture();
    const summary = computeWeeklySummary(fixture, 120, '2026-12-10');

    expect(summary.windowStart).toBe('2026-12-04');
    expect(summary.windowEnd).toBe('2026-12-10');
    expect(summary.totalMinutes).toBe(90);
    expect(summary.activeDays).toBe(3);
    expect(summary.progressPercent).toBe(75);
    expect(summary.remainingMinutes).toBe(30);

    const walk = summary.categoryTotals.find((c) => c.typeId === 'walking');
    const cycle = summary.categoryTotals.find((c) => c.typeId === 'outdoor-cycling');
    const circuit = summary.categoryTotals.find((c) => c.typeId === 'circuit-training');
    expect(walk?.minutes).toBe(35);
    expect(cycle?.minutes).toBe(30);
    expect(circuit?.minutes).toBe(25);

    const chartSum = summary.categoryTotals.reduce((acc, c) => acc + c.minutes, 0);
    expect(chartSum).toBe(summary.totalMinutes);

    const inactivity = computeInactivityAlert(fixture, '2026-12-10');
    expect(inactivity.status).toBe('active');
    expect(inactivity.daysSinceLast).toBe(0);
  });

  it('updates totals after deleting Dec 10 and editing Dec 8 cycling to Dec 7', () => {
    const withoutDec10 = makeFixture().filter((a) => a.id !== 'a5');
    const afterDelete = computeWeeklySummary(withoutDec10, 120, '2026-12-10');
    expect(afterDelete.totalMinutes).toBe(65);
    expect(afterDelete.activeDays).toBe(2);
    expect(afterDelete.remainingMinutes).toBe(55);

    // At Dec 11 with latest Dec 8 -> 3 calendar days -> inactivity alert
    const inactivityDec11 = computeInactivityAlert(withoutDec10, '2026-12-11');
    expect(inactivityDec11.status).toBe('inactive');
    expect(inactivityDec11.daysSinceLast).toBe(3);
    expect(inactivityDec11.latestDate).toBe('2026-12-08');

    // Sequential edit after deleting Dec 10: Dec 8 cycling -> Dec 7 gives 65m and 3 active days
    const editedAfterDelete = withoutDec10.map((a) =>
      a.id === 'a3' ? { ...a, date: '2026-12-07' } : a,
    );
    const afterSeqEdit = computeWeeklySummary(editedAfterDelete, 120, '2026-12-10');
    expect(afterSeqEdit.totalMinutes).toBe(65);
    expect(afterSeqEdit.activeDays).toBe(3);

    // On full fixture (with Dec 10), editing Dec 8 cycling -> Dec 7 gives 90m and 4 active days
    const editedFull = makeFixture().map((a) =>
      a.id === 'a3' ? { ...a, date: '2026-12-07' } : a,
    );
    const afterFullEdit = computeWeeklySummary(editedFull, 120, '2026-12-10');
    expect(afterFullEdit.totalMinutes).toBe(90);
    expect(afterFullEdit.activeDays).toBe(4);
  });
});

describe('Date boundaries & validation', () => {
  it('validates leap years and rejects impossible dates', () => {
    expect(isValidLocalDate('2024-02-29')).toBe(true);
    expect(isValidLocalDate('2026-02-29')).toBe(false);
    expect(isValidLocalDate('2026-04-31')).toBe(false);
    expect(addCalendarDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(calendarDaysDiff('2026-12-11', '2026-12-08')).toBe(3);
  });

  it('rejects invalid activity inputs and date ranges', () => {
    const futureErr = validateActivityInput(
      { date: '2026-12-11', typeId: 'walking', minutes: 20, energy: 3 },
      '2026-12-10',
    );
    expect(futureErr.date).toBeDefined();

    const zeroErr = validateActivityInput(
      { date: '2026-12-10', typeId: 'walking', minutes: 0, energy: 6, note: 'x'.repeat(241) },
      '2026-12-10',
    );
    expect(hasValidationErrors(zeroErr)).toBe(true);
    expect(zeroErr.minutes).toBeDefined();
    expect(zeroErr.energy).toBeDefined();
    expect(zeroErr.note).toBeDefined();

    expect(validateGoalMinutes(0)).not.toBeNull();
    expect(validateGoalMinutes(Number.NaN)).not.toBeNull();
    expect(validateGoalMinutes(150)).toBeNull();
    expect(validateDateRange('2026-12-10', '2026-12-05')).not.toBeNull();
  });

  it('handles zero records, goal-over states, and history filter isolation', () => {
    const emptySummary = computeWeeklySummary([], 120, '2026-12-10');
    expect(emptySummary.totalMinutes).toBe(0);
    expect(emptySummary.activeDays).toBe(0);
    expect(computeInactivityAlert([], '2026-12-10').status).toBe('no-history');

    const overSummary = computeWeeklySummary(
      [
        {
          id: 'big',
          date: '2026-12-10',
          typeId: 'running',
          durationSeconds: 180 * 60,
          energy: 5,
          source: 'manual',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      120,
      '2026-12-10',
    );
    expect(overSummary.progressPercent).toBe(150);
    expect(overSummary.ringPercent).toBe(100);
    expect(overSummary.remainingMinutes).toBe(0);
    expect(computeGoalAlert(180, 120).status).toBe('goal-met');

    const filtered = filterActivities(makeFixture(), {
      typeId: 'walking',
      fromDate: '2026-12-04',
      toDate: '2026-12-08',
      query: '',
    });
    expect(filtered).toHaveLength(2);
  });
});

describe('Energy lens & weekly comparison', () => {
  it('enforces >=3 sample threshold per category and handles zero prior week', () => {
    const fixture = makeFixture();
    const lens = computeEnergyLens(fixture, '2026-12-10');
    // Walking has 3 samples (Dec 3, Dec 4, Dec 8), cycling 1, circuit 1
    expect(lens.comparableTypes.map((t) => t.typeId)).toEqual(['walking']);
    expect(lens.comparableTypes[0]?.meanEnergy).toBe(4);

    const comp = computeWeeklyComparison(
      fixture.filter((a) => a.date >= '2026-12-04'),
      '2026-12-10',
    );
    expect(comp.previousMinutes).toBe(0);
    expect(comp.percentChange).toBeNull();
    expect(comp.absoluteDiffMinutes).toBe(90);
  });
});

describe('Recording state machine & GPS route math', () => {
  it('tracks active time via timestamps and excludes paused/interrupted gaps', () => {
    let now = 1_000_000;
    const clock = { now: () => now };

    let draft = createSessionDraft({ typeId: 'running', mode: 'timer' }, clock);
    now += 60_000; // +60s active
    draft = pauseSessionDraft(draft, clock);
    now += 300_000; // +300s paused (must NOT count)
    expect(getActiveMs(draft, now)).toBe(60_000);

    draft = resumeSessionDraft(draft, clock);
    now += 30_000; // +30s active
    draft = interruptSessionDraft(draft, 'Tab hidden', clock);
    now += 120_000; // +120s interrupted (must NOT count)
    draft = finishSessionDraft(draft, clock);
    expect(draft.state).toBe('review');
    expect(draft.activeAccumulatedMs).toBe(90_000);
  });

  it('rejects bad GPS samples, stationary jitter, and does not bridge paused segments', () => {
    const p1: RoutePoint = { lat: 12.9716, lon: 77.5946, timestamp: 1000, accuracyM: 10 };
    expect(evaluateRoutePoint(p1, undefined).accepted).toBe(true);

    // Poor accuracy (>50m)
    expect(
      evaluateRoutePoint({ lat: 12.972, lon: 77.595, timestamp: 5000, accuracyM: 120 }, p1).reason,
    ).toBe('poor-accuracy');

    // Out of order
    expect(
      evaluateRoutePoint({ lat: 12.972, lon: 77.595, timestamp: 900, accuracyM: 10 }, p1).reason,
    ).toBe('out-of-order');

    // Duplicate timestamp
    expect(
      evaluateRoutePoint({ lat: 12.972, lon: 77.595, timestamp: 1000, accuracyM: 10 }, p1).reason,
    ).toBe('duplicate');

    // Stationary jitter (< accuracy threshold)
    expect(
      evaluateRoutePoint({ lat: 12.971605, lon: 77.594605, timestamp: 3000, accuracyM: 10 }, p1)
        .reason,
    ).toBe('stationary-jitter');

    // Implausible jump (e.g. 500m in 1s)
    expect(
      evaluateRoutePoint({ lat: 12.98, lon: 77.6, timestamp: 2000, accuracyM: 10 }, p1).reason,
    ).toBe('implausible-jump');

    // Segment gap is not bridged
    const p2: RoutePoint = { lat: 12.9726, lon: 77.5946, timestamp: 30_000, accuracyM: 8 };
    const segDist = haversineMeters(p1.lat, p1.lon, p2.lat, p2.lon);
    expect(segDist).toBeGreaterThan(100);
    // Two separate single-point segments => 0 distance (never bridged)
    expect(computeRouteDistanceMeters([[p1], [p2]])).toBe(0);
    expect(computePaceMinPerKm(0, 60)).toBeNull();
    expect(computeAverageSpeedMps(0, 60)).toBeNull();
  });
});

describe('PULSE Wrapped 4-day availability schedule', () => {
  it('unlocks weekly on Sunday for 4 days, monthly on month-end for 4 days, yearly on Dec 31 for 4 days', () => {
    // 2026-12-13 is Sunday -> Weekly unlocked (4 days left), Monthly locked, Yearly locked
    const sun = getWrapAvailability('2026-12-13');
    expect(sun.weekly.unlocked).toBe(true);
    expect(sun.weekly.daysLeft).toBe(4);
    expect(sun.monthly.unlocked).toBe(false);
    expect(sun.yearly.unlocked).toBe(false);

    // 2026-12-17 is Thursday (5th day after Sunday) -> Weekly locked
    const thu = getWrapAvailability('2026-12-17');
    expect(thu.weekly.unlocked).toBe(false);

    // 2026-12-31 is Thursday -> Monthly & Yearly unlocked (4 days left)
    const dec31 = getWrapAvailability('2026-12-31');
    expect(dec31.monthly.unlocked).toBe(true);
    expect(dec31.yearly.unlocked).toBe(true);
    expect(dec31.yearly.daysLeft).toBe(4);

    // 2027-01-03 (4th day from Dec 31) -> still unlocked (1 day left); 2027-01-04 -> locked
    expect(getWrapAvailability('2027-01-03').yearly.unlocked).toBe(true);
    expect(getWrapAvailability('2027-01-03').yearly.daysLeft).toBe(1);
    expect(getWrapAvailability('2027-01-04').yearly.unlocked).toBe(false);
  });
});
