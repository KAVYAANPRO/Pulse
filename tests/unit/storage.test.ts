import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildExportJson,
  deleteActivityAndRoute,
  deleteAllWorkspaceData,
  getRouteById,
  importBackupJson,
  loadWorkspaceData,
  resetDemoWorkspace,
  saveActivity,
} from '../../src/data/repositories';
import type { Activity, Route } from '../../src/domain/types';

describe('IndexedDB storage & namespace isolation', () => {
  beforeEach(async () => {
    await deleteAllWorkspaceData(false);
    await deleteAllWorkspaceData(true);
  });

  it('keeps demo and personal namespaces completely isolated', async () => {
    await resetDemoWorkspace('2026-12-10');
    const demoData = await loadWorkspaceData(true);
    const liveData = await loadWorkspaceData(false);

    expect(demoData.activities.length).toBeGreaterThan(0);
    expect(liveData.activities.length).toBe(0);

    const personalAct: Activity = {
      id: 'personal-1',
      date: '2026-12-10',
      typeId: 'walking',
      durationSeconds: 1800,
      energy: 4,
      source: 'manual',
      createdAt: 100,
      updatedAt: 100,
    };
    await saveActivity(false, personalAct);

    const liveAfter = await loadWorkspaceData(false);
    const demoAfter = await loadWorkspaceData(true);
    expect(liveAfter.activities).toHaveLength(1);
    expect(demoAfter.activities.some((a) => a.id === 'personal-1')).toBe(false);
  });

  it('deletes activity and associated route in one transaction', async () => {
    const route: Route = {
      id: 'r-1',
      activityId: 'act-r-1',
      segments: [[{ lat: 12.97, lon: 77.59, timestamp: 1000, accuracyM: 8 }]],
      source: 'gps',
    };
    const act: Activity = {
      id: 'act-r-1',
      date: '2026-12-10',
      typeId: 'running',
      durationSeconds: 900,
      energy: 5,
      source: 'gps',
      routeId: 'r-1',
      createdAt: 10,
      updatedAt: 10,
    };

    await saveActivity(false, act, route);
    expect(await getRouteById(false, 'r-1')).toBeDefined();

    await deleteActivityAndRoute(false, 'act-r-1');
    expect(await getRouteById(false, 'r-1')).toBeUndefined();
    const live = await loadWorkspaceData(false);
    expect(live.activities).toHaveLength(0);
  });

  it('exports without routes and rejects corrupt/unknown-version imports', async () => {
    await saveActivity(false, {
      id: 'exp-1',
      date: '2026-12-10',
      typeId: 'yoga',
      durationSeconds: 1200,
      energy: 4,
      source: 'manual',
      routeId: 'secret-route',
      createdAt: 1,
      updatedAt: 1,
    });

    const json = await buildExportJson(false);
    expect(json).not.toContain('secret-route');

    await deleteAllWorkspaceData(false);
    const res = await importBackupJson(false, json);
    expect(res.count).toBe(1);

    await expect(importBackupJson(false, '{"app":"OTHER","schemaVersion":99}')).rejects.toThrow();
  });
});
