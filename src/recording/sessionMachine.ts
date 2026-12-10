import { getTodayLocalDate } from '../domain/dates';
import type { SessionDraft } from '../domain/types';
import type { Clock } from './clock';
import { systemClock } from './clock';

export function createSessionDraft(
  params: {
    typeId: string;
    mode: 'timer' | 'gps' | 'demo';
    routeId?: string;
    id?: string;
  },
  clock: Clock = systemClock,
): SessionDraft {
  const now = clock.now();
  return {
    id: params.id ?? crypto.randomUUID(),
    typeId: params.typeId,
    state: 'recording',
    startedAt: now,
    sessionDate: getTodayLocalDate(new Date(now)),
    activeAccumulatedMs: 0,
    segmentStartedAt: now,
    routeId: params.routeId,
    mode: params.mode,
    updatedAt: now,
  };
}

export function getActiveMs(draft: SessionDraft, nowMs: number): number {
  if (draft.state === 'recording' && draft.segmentStartedAt !== undefined) {
    return draft.activeAccumulatedMs + Math.max(0, nowMs - draft.segmentStartedAt);
  }
  return draft.activeAccumulatedMs;
}

export function getElapsedMs(draft: SessionDraft, nowMs: number): number {
  return Math.max(0, nowMs - draft.startedAt);
}

export function pauseSessionDraft(
  draft: SessionDraft,
  clock: Clock = systemClock,
): SessionDraft {
  if (draft.state !== 'recording') return draft;
  const now = clock.now();
  const activeAccumulatedMs = getActiveMs(draft, now);
  return {
    ...draft,
    state: 'paused',
    activeAccumulatedMs,
    segmentStartedAt: undefined,
    updatedAt: now,
  };
}

export function resumeSessionDraft(
  draft: SessionDraft,
  clock: Clock = systemClock,
): SessionDraft {
  if (draft.state !== 'paused' && draft.state !== 'interrupted') return draft;
  const now = clock.now();
  return {
    ...draft,
    state: 'recording',
    segmentStartedAt: now,
    interruptionReason: undefined,
    updatedAt: now,
  };
}

export function interruptSessionDraft(
  draft: SessionDraft,
  reason: string,
  clock: Clock = systemClock,
): SessionDraft {
  if (draft.state !== 'recording') return draft;
  const now = clock.now();
  const activeAccumulatedMs = getActiveMs(draft, now);
  return {
    ...draft,
    state: 'interrupted',
    activeAccumulatedMs,
    segmentStartedAt: undefined,
    interruptionReason: reason,
    updatedAt: now,
  };
}

export function finishSessionDraft(
  draft: SessionDraft,
  clock: Clock = systemClock,
): SessionDraft {
  if (draft.state === 'review') return draft;
  const now = clock.now();
  const activeAccumulatedMs = getActiveMs(draft, now);
  return {
    ...draft,
    state: 'review',
    activeAccumulatedMs,
    segmentStartedAt: undefined,
    updatedAt: now,
  };
}
