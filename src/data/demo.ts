import { addCalendarDays, getTodayLocalDate } from '../domain/dates';
import type { Activity, Route, RoutePoint } from '../domain/types';

/**
 * Generates a synthetic, non-personal loop route for the isolated demo workspace.
 * Coordinates are purely fictional synthetic offsets around (0, 0) / synthetic campus loop.
 */
export function buildSyntheticDemoRoute(routeId: string, baseTimestamp: number): Route {
  const baseLat = 12.9716;
  const baseLon = 77.5946;
  const offsets: Array<[number, number, number]> = [
    [0, 0, 2.4],
    [0.0008, 0.0005, 2.7],
    [0.0017, 0.0011, 2.8],
    [0.0024, 0.0006, 2.6],
    [0.0029, -0.0004, 2.5],
    [0.0021, -0.0012, 2.7],
    [0.0011, -0.0009, 2.6],
    [0.0002, -0.0003, 2.4],
  ];

  const segment: RoutePoint[] = offsets.map(([dLat, dLon, speed], idx) => ({
    lat: baseLat + dLat,
    lon: baseLon + dLon,
    timestamp: baseTimestamp + idx * 180_000,
    accuracyM: 8,
    speedMps: speed,
  }));

  return {
    id: routeId,
    segments: [segment],
    source: 'demo',
  };
}

/**
 * Builds deterministic fictional student activities relative to todayStr.
 * Never uses real user data or real sensor readings.
 */
export function buildDemoSeedData(todayStr: string = getTodayLocalDate()): {
  activities: Activity[];
  routes: Route[];
  goalMinutes: number;
} {
  const now = Date.now();
  const demoRouteId = 'demo-route-campus-loop';
  const demoActivityId = 'demo-act-1';
  const demoRoute = buildSyntheticDemoRoute(demoRouteId, now - 86_400_000);
  demoRoute.activityId = demoActivityId;

  const activities: Activity[] = [
    {
      id: demoActivityId,
      date: todayStr,
      typeId: 'running',
      durationSeconds: 1800,
      energy: 5,
      note: 'Simulated campus loop before morning lecture (fictional demo).',
      source: 'demo',
      createdAt: now - 3_600_000,
      updatedAt: now - 3_600_000,
      distanceM: 3200,
      steps: 3900,
      stepsSource: 'estimated',
      routeId: demoRouteId,
      activeSeconds: 1800,
      elapsedSeconds: 1920,
    },
    {
      id: 'demo-act-2',
      date: addCalendarDays(todayStr, -1),
      typeId: 'walking',
      durationSeconds: 1500,
      energy: 4,
      note: 'Evening walk between library and hostel.',
      source: 'demo',
      createdAt: now - 86_400_000,
      updatedAt: now - 86_400_000,
      distanceM: 1900,
      steps: 2450,
      stepsSource: 'estimated',
    },
    {
      id: 'demo-act-3',
      date: addCalendarDays(todayStr, -2),
      typeId: 'yoga',
      durationSeconds: 1200,
      energy: 4,
      note: 'Desk-break mobility & stretching.',
      source: 'demo',
      createdAt: now - 2 * 86_400_000,
      updatedAt: now - 2 * 86_400_000,
    },
    {
      id: 'demo-act-4',
      date: addCalendarDays(todayStr, -4),
      typeId: 'outdoor-cycling',
      durationSeconds: 2100,
      energy: 5,
      note: 'Afternoon ride around synthetic park loop.',
      source: 'demo',
      createdAt: now - 4 * 86_400_000,
      updatedAt: now - 4 * 86_400_000,
      distanceM: 8400,
    },
    {
      id: 'demo-act-5',
      date: addCalendarDays(todayStr, -5),
      typeId: 'walking',
      durationSeconds: 1200,
      energy: 4,
      note: 'Brisk walk after lab session.',
      source: 'demo',
      createdAt: now - 5 * 86_400_000,
      updatedAt: now - 5 * 86_400_000,
    },
    {
      id: 'demo-act-6',
      date: addCalendarDays(todayStr, -8),
      typeId: 'walking',
      durationSeconds: 1800,
      energy: 4,
      note: 'Morning walk with headphones.',
      source: 'demo',
      createdAt: now - 8 * 86_400_000,
      updatedAt: now - 8 * 86_400_000,
    },
    {
      id: 'demo-act-7',
      date: addCalendarDays(todayStr, -10),
      typeId: 'circuit-training',
      durationSeconds: 1800,
      energy: 3,
      note: 'Quick bodyweight circuit.',
      source: 'demo',
      createdAt: now - 10 * 86_400_000,
      updatedAt: now - 10 * 86_400_000,
    },
    {
      id: 'demo-act-8',
      date: addCalendarDays(todayStr, -12),
      typeId: 'yoga',
      durationSeconds: 900,
      energy: 3,
      note: 'Short study-break reset.',
      source: 'demo',
      createdAt: now - 12 * 86_400_000,
      updatedAt: now - 12 * 86_400_000,
    },
    {
      id: 'demo-act-9',
      date: addCalendarDays(todayStr, -15),
      typeId: 'yoga',
      durationSeconds: 1500,
      energy: 4,
      note: 'Evening wind-down stretch.',
      source: 'demo',
      createdAt: now - 15 * 86_400_000,
      updatedAt: now - 15 * 86_400_000,
    },
    {
      id: 'demo-act-10',
      date: addCalendarDays(todayStr, -19),
      typeId: 'running',
      durationSeconds: 1500,
      energy: 4,
      note: 'Easy 25m jog.',
      source: 'demo',
      createdAt: now - 19 * 86_400_000,
      updatedAt: now - 19 * 86_400_000,
    },
    {
      id: 'demo-act-11',
      date: addCalendarDays(todayStr, -22),
      typeId: 'running',
      durationSeconds: 1800,
      energy: 5,
      note: 'Weekend tempo run.',
      source: 'demo',
      createdAt: now - 22 * 86_400_000,
      updatedAt: now - 22 * 86_400_000,
    },
  ];

  return {
    activities,
    routes: [demoRoute],
    goalMinutes: 150,
  };
}
