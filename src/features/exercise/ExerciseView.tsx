import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Search,
  Square,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActivityIcon } from '../../components/ActivityIcon';
import { RouteSchematic } from '../../components/RouteSchematic';
import { ACTIVITY_CATALOG, ENERGY_LABELS, getActivityType } from '../../domain/catalog';
import { getTodayLocalDate } from '../../domain/dates';
import { evaluateAgeAdvisory } from '../../domain/guidance';
import { formatDurationClock } from '../../domain/metrics';
import {
  computeAverageSpeedMps,
  computeCurrentSpeedMps,
  computePaceMinPerKm,
  computeRouteDistanceMeters,
  evaluateRoutePoint,
  formatDistance,
  formatPace,
  formatSpeed,
} from '../../domain/routeMath';
import type {
  Activity,
  ActivityCategory,
  EnergyRating,
  Route,
  RoutePoint,
  SessionDraft,
  UnitSystem,
} from '../../domain/types';
import {
  MAX_NOTE_LENGTH,
  hasValidationErrors,
  validateActivityInput,
  validateGoalMinutes,
} from '../../domain/validation';
import { startGpsWatch, type GpsPermissionState, type GpsWatcher } from '../../recording/gpsAdapter';
import {
  createSessionDraft,
  finishSessionDraft,
  getActiveMs,
  getElapsedMs,
  interruptSessionDraft,
  pauseSessionDraft,
  resumeSessionDraft,
} from '../../recording/sessionMachine';
import { acquireWakeLock, type WakeLockHandle } from '../../recording/wakeLock';
import { formatKmMilestoneCue, isSpeechSupported, speakCue, stopSpeech } from '../../recording/voiceCoach';

interface ExerciseViewProps {
  isDemo: boolean;
  gpsLabEnabled: boolean;
  mapTilesOptIn: boolean;
  units: UnitSystem;
  goalMinutes: number;
  age?: number;
  initialDraft: SessionDraft | null;
  initialRoute: Route | null;
  onUpdateGoal: (minutes: number) => Promise<void>;
  onSaveDraft: (draft: SessionDraft) => Promise<void>;
  onClearDraft: (draftId: string) => Promise<void>;
  onSaveRoute: (route: Route) => Promise<void>;
  onDeleteRoute: (routeId: string) => Promise<void>;
  onCompleteSave: (activity: Activity, route?: Route) => Promise<void>;
  onOpenManualLog: (typeId: string) => void;
}

const DEMO_LOOP_OFFSETS: Array<[number, number]> = [
  [0, 0],
  [0.0005, 0.0004],
  [0.0011, 0.0009],
  [0.0017, 0.0006],
  [0.0021, -0.0001],
  [0.0016, -0.0008],
  [0.0009, -0.0006],
  [0.0002, -0.0002],
];

export function ExerciseView({
  isDemo,
  gpsLabEnabled,
  mapTilesOptIn,
  units,
  goalMinutes,
  age,
  initialDraft,
  initialRoute,
  onUpdateGoal,
  onSaveDraft,
  onClearDraft,
  onSaveRoute,
  onDeleteRoute,
  onCompleteSave,
  onOpenManualLog,
}: ExerciseViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ActivityCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeId, setSelectedTypeId] = useState<string>('running');
  const [goalText, setGoalText] = useState(String(goalMinutes));
  const [goalErr, setGoalErr] = useState<string | null>(null);
  const [savingGoal, setSavingGoal] = useState(false);

  const [draft, setDraft] = useState<SessionDraft | null>(initialDraft);
  const [route, setRoute] = useState<Route | null>(initialRoute);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [gpsStatus, setGpsStatus] = useState<GpsPermissionState>('prompt');
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => isSpeechSupported());
  const [autoPauseNotice, setAutoPauseNotice] = useState<string | null>(null);

  // Review state
  const [reviewDate, setReviewDate] = useState(getTodayLocalDate());
  const [reviewMinutes, setReviewMinutes] = useState('1');
  const [reviewEnergy, setReviewEnergy] = useState<number>(4);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewDistanceKm, setReviewDistanceKm] = useState('');
  const [reviewErrors, setReviewErrors] = useState<Record<string, string | undefined>>({});
  const [savingReview, setSavingReview] = useState(false);

  const gpsWatchRef = useRef<GpsWatcher | null>(null);
  const wakeLockRef = useRef<WakeLockHandle | null>(null);
  const demoStepRef = useRef(0);
  const savedActivityIdRef = useRef<string | null>(null);
  const syncedDraftIdRef = useRef<string | null>(null);
  const lastMovementAtRef = useRef<number>(Date.now());
  const lastAnnouncedKmRef = useRef<number>(0);

  // Sync recovered draft only once per draft ID (never re-populate after save/discard)
  useEffect(() => {
    if (initialDraft && initialDraft.id !== syncedDraftIdRef.current) {
      syncedDraftIdRef.current = initialDraft.id;
      setDraft(initialDraft);
      if (initialDraft.state === 'review') {
        const mins = Math.max(0.1, Math.round((initialDraft.activeAccumulatedMs / 60000) * 10) / 10);
        setReviewMinutes(String(mins));
        setReviewDate(initialDraft.sessionDate);
      }
      if (initialRoute) {
        setRoute(initialRoute);
      }
    }
  }, [initialDraft, initialRoute]);

  // Live clock tick while recording
  useEffect(() => {
    if (!draft || draft.state !== 'recording') return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [draft]);

  // Demo synthetic route playback tick (no permissions, no network)
  useEffect(() => {
    if (!draft || draft.state !== 'recording' || draft.mode !== 'demo') return;
    const id = window.setInterval(() => {
      const idx = demoStepRef.current % DEMO_LOOP_OFFSETS.length;
      const cycle = Math.floor(demoStepRef.current / DEMO_LOOP_OFFSETS.length);
      demoStepRef.current += 1;
      const offset = DEMO_LOOP_OFFSETS[idx] ?? [0, 0];
      const pt: RoutePoint = {
        lat: 12.9716 + offset[0] + cycle * 0.00005,
        lon: 77.5946 + offset[1],
        timestamp: Date.now(),
        accuracyM: 6,
        speedMps: 2.6,
      };
      setRoute((prev) => {
        const base: Route = prev ?? {
          id: draft.routeId ?? crypto.randomUUID(),
          segments: [[]],
          source: 'demo',
        };
        const segments = base.segments.length > 0 ? [...base.segments] : [[]];
        const lastIdx = segments.length - 1;
        const lastSeg = [...(segments[lastIdx] ?? []), pt];
        segments[lastIdx] = lastSeg;
        const nextRoute = { ...base, segments };
        void onSaveRoute(nextRoute);
        return nextRoute;
      });
    }, 3000);
    return () => window.clearInterval(id);
  }, [draft, onSaveRoute]);

  // Visibility change -> interrupt active recording so background gaps are never silently counted
  useEffect(() => {
    if (!draft || draft.state !== 'recording') return;
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        gpsWatchRef.current?.stop();
        gpsWatchRef.current = null;
        void wakeLockRef.current?.release();
        wakeLockRef.current = null;

        const interrupted = interruptSessionDraft(
          draft,
          'Tab moved to background. Active timer paused so hidden time is not counted.',
        );
        setDraft(interrupted);
        void onSaveDraft(interrupted);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [draft, onSaveDraft]);

  // 1 km milestone voice announcement (for demo & live GPS)
  useEffect(() => {
    if (!draft || draft.state !== 'recording' || !route) return;
    const distanceM = computeRouteDistanceMeters(route.segments);
    const completedKm = Math.floor(distanceM / 1000);
    if (completedKm > lastAnnouncedKmRef.current && completedKm >= 1) {
      lastAnnouncedKmRef.current = completedKm;
      const activeSec = Math.max(1, Math.floor(getActiveMs(draft, Date.now()) / 1000));
      const pace = computePaceMinPerKm(distanceM, activeSec);
      speakCue(formatKmMilestoneCue(completedKm, activeSec, pace), voiceEnabled);
    }
  }, [draft, route, voiceEnabled]);

  // Auto-pause when live GPS detects no movement for 15 seconds
  useEffect(() => {
    if (!draft || draft.state !== 'recording' || draft.mode !== 'gps') return;
    const id = window.setInterval(() => {
      if (Date.now() - lastMovementAtRef.current >= 15_000) {
        gpsWatchRef.current?.stop();
        gpsWatchRef.current = null;
        void wakeLockRef.current?.release();
        wakeLockRef.current = null;

        const paused = pauseSessionDraft(draft);
        setDraft(paused);
        setAutoPauseNotice('Auto-paused: no movement detected for 15 seconds.');
        void onSaveDraft(paused);
        speakCue('Auto-paused. No movement detected.', voiceEnabled);
      }
    }, 2000);
    return () => window.clearInterval(id);
  }, [draft, onSaveDraft, voiceEnabled]);

  // Cleanup watchers, speech & wake lock on unmount
  useEffect(() => {
    return () => {
      gpsWatchRef.current?.stop();
      gpsWatchRef.current = null;
      stopSpeech();
      void wakeLockRef.current?.release();
      wakeLockRef.current = null;
    };
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ACTIVITY_CATALOG.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q && !item.label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [categoryFilter, searchQuery]);

  const selectedMeta = getActivityType(selectedTypeId);

  const attachGpsWatcher = (currentDraft: SessionDraft) => {
    gpsWatchRef.current?.stop();
    gpsWatchRef.current = startGpsWatch({
      onStatus: (status, msg) => {
        setGpsStatus(status);
        setGpsMessage(msg ?? null);
      },
      onPoint: (point) => {
        setRoute((prev) => {
          const base: Route = prev ?? {
            id: currentDraft.routeId ?? crypto.randomUUID(),
            segments: [[]],
            source: 'gps',
          };
          const segments = base.segments.length > 0 ? [...base.segments] : [[]];
          const lastIdx = segments.length - 1;
          const activeSeg = segments[lastIdx] ?? [];
          const lastAccepted = activeSeg[activeSeg.length - 1];
          const check = evaluateRoutePoint(point, lastAccepted);
          if (!check.accepted) return prev;
          lastMovementAtRef.current = Date.now();
          segments[lastIdx] = [...activeSeg, point];
          const next = { ...base, segments };
          void onSaveRoute(next);
          return next;
        });
      },
    });
  };

  const handleStartSession = async (mode: 'timer' | 'gps' | 'demo') => {
    if (draft) return; // Prevent concurrent sessions
    savedActivityIdRef.current = null;
    demoStepRef.current = 0;
    lastAnnouncedKmRef.current = 0;
    lastMovementAtRef.current = Date.now();
    setAutoPauseNotice(null);

    const needsRoute = mode === 'demo' || mode === 'gps';
    const routeId = needsRoute ? crypto.randomUUID() : undefined;
    const newDraft = createSessionDraft({
      typeId: selectedTypeId,
      mode,
      routeId,
    });

    if (needsRoute && routeId) {
      const initialSegments: RoutePoint[][] =
        mode === 'demo'
          ? [
              [
                {
                  lat: 12.9716 + DEMO_LOOP_OFFSETS[0]![0],
                  lon: 77.5946 + DEMO_LOOP_OFFSETS[0]![1],
                  timestamp: Date.now() - 3000,
                  accuracyM: 6,
                  speedMps: 2.5,
                },
                {
                  lat: 12.9716 + DEMO_LOOP_OFFSETS[1]![0],
                  lon: 77.5946 + DEMO_LOOP_OFFSETS[1]![1],
                  timestamp: Date.now(),
                  accuracyM: 6,
                  speedMps: 2.6,
                },
              ],
            ]
          : [[]];
      if (mode === 'demo') demoStepRef.current = 2;
      const initialR: Route = {
        id: routeId,
        segments: initialSegments,
        source: mode === 'demo' ? 'demo' : 'gps',
      };
      setRoute(initialR);
      await onSaveRoute(initialR);
    } else {
      setRoute(null);
    }

    setNowMs(Date.now());
    setDraft(newDraft);
    await onSaveDraft(newDraft);

    wakeLockRef.current = await acquireWakeLock();
    if (mode === 'gps') {
      attachGpsWatcher(newDraft);
    }
    speakCue(`Started ${getActivityType(selectedTypeId).label}.`, voiceEnabled);
  };

  const handlePause = async () => {
    if (!draft || draft.state !== 'recording') return;
    gpsWatchRef.current?.stop();
    gpsWatchRef.current = null;
    await wakeLockRef.current?.release();
    wakeLockRef.current = null;

    const paused = pauseSessionDraft(draft);
    setDraft(paused);
    await onSaveDraft(paused);
    speakCue('Workout paused.', voiceEnabled);
  };

  const handleResume = async () => {
    if (!draft || (draft.state !== 'paused' && draft.state !== 'interrupted')) return;
    lastMovementAtRef.current = Date.now();
    setAutoPauseNotice(null);
    const resumed = resumeSessionDraft(draft);
    setDraft(resumed);
    setNowMs(Date.now());
    await onSaveDraft(resumed);

    // Start a fresh route segment so paused/interrupted gaps are never bridged
    if (route) {
      const updatedRoute: Route = {
        ...route,
        segments: [...route.segments, []],
      };
      setRoute(updatedRoute);
      await onSaveRoute(updatedRoute);
    }

    wakeLockRef.current = await acquireWakeLock();
    if (resumed.mode === 'gps') {
      attachGpsWatcher(resumed);
    }
    speakCue('Workout resumed.', voiceEnabled);
  };

  const handleFinish = async () => {
    if (!draft) return;
    gpsWatchRef.current?.stop();
    gpsWatchRef.current = null;
    await wakeLockRef.current?.release();
    wakeLockRef.current = null;

    const finished = finishSessionDraft(draft);
    setDraft(finished);
    await onSaveDraft(finished);

    const activeMins = Math.max(
      0.5,
      Math.round((finished.activeAccumulatedMs / 60000) * 10) / 10,
    );
    setReviewDate(finished.sessionDate);
    setReviewMinutes(String(activeMins));
    setReviewEnergy(4);
    setReviewNote('');
    const distM = route ? computeRouteDistanceMeters(route.segments) : 0;
    setReviewDistanceKm(distM > 0 ? (distM / 1000).toFixed(2) : '');
    setReviewErrors({});
  };

  const handleDiscard = async () => {
    gpsWatchRef.current?.stop();
    gpsWatchRef.current = null;
    await wakeLockRef.current?.release();
    wakeLockRef.current = null;

    if (draft?.routeId) {
      await onDeleteRoute(draft.routeId);
    }
    if (draft) {
      await onClearDraft(draft.id);
    }
    setDraft(null);
    setRoute(null);
    savedActivityIdRef.current = null;
  };

  const handleRemoveRouteOnly = async () => {
    if (!route || !draft) return;
    await onDeleteRoute(route.id);
    setRoute(null);
    setReviewDistanceKm('');
    const updatedDraft = { ...draft, routeId: undefined, updatedAt: Date.now() };
    setDraft(updatedDraft);
    await onSaveDraft(updatedDraft);
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || savingReview) return;

    const parsedMins = Number(reviewMinutes);
    const parsedDistM =
      reviewDistanceKm.trim() !== '' ? Number(reviewDistanceKm) * 1000 : undefined;

    const errs = validateActivityInput(
      {
        date: reviewDate,
        typeId: draft.typeId,
        minutes: parsedMins,
        energy: reviewEnergy,
        note: reviewNote.trim() || undefined,
        distanceM: parsedDistM,
      },
      getTodayLocalDate(),
    );

    if (hasValidationErrors(errs)) {
      setReviewErrors(errs as Record<string, string | undefined>);
      return;
    }

    setSavingReview(true);
    try {
      // Idempotent activity ID prevents duplicate saves on double-click
      if (!savedActivityIdRef.current) {
        savedActivityIdRef.current = draft.id;
      }
      const now = Date.now();
      const activeSecs = Math.max(1, Math.round(draft.activeAccumulatedMs / 1000));
      const elapsedSecs = Math.max(activeSecs, Math.round((now - draft.startedAt) / 1000));

      const activity: Activity = {
        id: savedActivityIdRef.current,
        date: reviewDate,
        typeId: draft.typeId,
        durationSeconds: Math.round(parsedMins * 60),
        energy: reviewEnergy as EnergyRating,
        note: reviewNote.trim() || undefined,
        source: draft.mode === 'demo' ? 'demo' : draft.mode === 'gps' ? 'gps' : 'timer',
        createdAt: now,
        updatedAt: now,
        distanceM: parsedDistM !== undefined ? Math.round(parsedDistM) : undefined,
        routeId: route?.id,
        activeSeconds: activeSecs,
        elapsedSeconds: elapsedSecs,
      };

      await onClearDraft(draft.id);
      await onCompleteSave(activity, route ?? undefined);
      setDraft(null);
      setRoute(null);
    } finally {
      setSavingReview(false);
    }
  };

  // Active Recording or Review UI
  if (draft) {
    const meta = getActivityType(draft.typeId);
    const activeMs = getActiveMs(draft, nowMs);
    const elapsedMs = getElapsedMs(draft, nowMs);
    const activeSec = Math.floor(activeMs / 1000);
    const elapsedSec = Math.floor(elapsedMs / 1000);
    const distanceM = route ? computeRouteDistanceMeters(route.segments) : 0;
    const avgSpeed = computeAverageSpeedMps(distanceM, activeSec);
    const curSpeed = route ? computeCurrentSpeedMps(route.segments, nowMs) : null;
    const pace = meta.supportsPace ? computePaceMinPerKm(distanceM, activeSec) : null;

    if (draft.state === 'review') {
      return (
        <div className="mx-auto max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Session review · Source: {draft.mode.toUpperCase()}
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{meta.label}</h1>
            </div>
            {draft.mode === 'demo' && (
              <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-bold text-[var(--btn-primary-bg)]">
                SIMULATION
              </span>
            )}
          </div>

          <form
            onSubmit={handleSaveReview}
            noValidate
            className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rev-date" className="mb-1 block text-sm font-semibold">
                  Activity date *
                </label>
                <input
                  id="rev-date"
                  type="date"
                  max={getTodayLocalDate()}
                  value={reviewDate}
                  onChange={(e) => setReviewDate(e.target.value)}
                  className="min-h-11 w-full px-3 py-2"
                />
                {reviewErrors.date && (
                  <p className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {reviewErrors.date}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="rev-mins" className="mb-1 block text-sm font-semibold">
                  Duration (minutes) *
                </label>
                <input
                  id="rev-mins"
                  type="text"
                  inputMode="decimal"
                  value={reviewMinutes}
                  onChange={(e) => setReviewMinutes(e.target.value)}
                  className="min-h-11 w-full px-3 py-2 tabular-nums"
                />
                {reviewErrors.minutes && (
                  <p className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {reviewErrors.minutes}
                  </p>
                )}
              </div>
            </div>

            <fieldset className="rounded-xl border border-[var(--border-subtle)] p-3">
              <legend className="px-1 text-sm font-semibold">
                Energy after session (1–5) *
              </legend>
              <div className="mt-2 grid grid-cols-5 gap-2">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <label
                    key={lvl}
                    className={`flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs font-semibold ${
                      reviewEnergy === lvl
                        ? 'border-[var(--btn-primary-bg)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reviewEnergy"
                      value={lvl}
                      checked={reviewEnergy === lvl}
                      onChange={() => setReviewEnergy(lvl)}
                      className="sr-only"
                    />
                    <span className="text-base font-bold tabular-nums">{lvl}</span>
                    <span className="hidden sm:inline">{ENERGY_LABELS[lvl].split(' — ')[1]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {meta.supportsManualDistance && (
              <div>
                <label htmlFor="rev-dist" className="mb-1 block text-sm font-semibold">
                  Distance (km, optional)
                </label>
                <input
                  id="rev-dist"
                  type="text"
                  inputMode="decimal"
                  value={reviewDistanceKm}
                  onChange={(e) => setReviewDistanceKm(e.target.value)}
                  className="min-h-11 w-full px-3 py-2 tabular-nums"
                />
              </div>
            )}

            {route && (
              <div className="space-y-2">
                <RouteSchematic route={route} mapTilesOptIn={mapTilesOptIn} />
                <button
                  type="button"
                  onClick={handleRemoveRouteOnly}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-bg)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Discard route only
                </button>
              </div>
            )}

            <div>
              <div className="mb-1 flex justify-between">
                <label htmlFor="rev-note" className="text-sm font-semibold">
                  Note (optional)
                </label>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  {reviewNote.length}/{MAX_NOTE_LENGTH}
                </span>
              </div>
              <textarea
                id="rev-note"
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                className="w-full px-3 py-2"
                placeholder="Optional session reflection"
              />
              {reviewErrors.note && (
                <p className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {reviewErrors.note}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleDiscard}
                className="min-h-11 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-bg)]"
              >
                Discard session
              </button>
              <button
                type="submit"
                disabled={savingReview}
                className="min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2 text-sm font-semibold text-[var(--btn-primary-text)] disabled:opacity-60"
              >
                {savingReview ? 'Saving...' : 'Save session'}
              </button>
            </div>
          </form>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]">
              <ActivityIcon typeId={draft.typeId} />
            </span>
            <div>
              <h1 className="text-xl font-extrabold">{meta.label}</h1>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Status: {draft.state} · {draft.mode === 'demo' ? 'SIMULATION' : draft.mode.toUpperCase()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              aria-pressed={voiceEnabled}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
            >
              {voiceEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[var(--accent-neon)]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              )}
              Voice {voiceEnabled ? 'On' : 'Off'}
            </button>
            {draft.mode === 'demo' && (
              <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-bold text-[var(--btn-primary-bg)]">
                SIMULATION — NO REAL GPS
              </span>
            )}
          </div>
        </div>

        {autoPauseNotice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent-neon)] bg-[var(--bg-elevated)] p-3.5 text-sm"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-neon)]" aria-hidden="true" />
            <span>{autoPauseNotice}</span>
          </div>
        )}

        {draft.state === 'interrupted' && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent-neon)] bg-[var(--bg-elevated)] p-4 text-sm"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-neon)]" aria-hidden="true" />
            <div>
              <p className="font-bold">Session interrupted</p>
              <p className="text-[var(--text-muted)]">
                {draft.interruptionReason ?? 'Session paused due to reload or tab switch.'}
              </p>
            </div>
          </div>
        )}

        {gpsMessage && draft.mode === 'gps' && (
          <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--text-muted)]">
            GPS ({gpsStatus}): {gpsMessage}
          </p>
        )}

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Active duration
          </p>
          <p className="mt-1 text-5xl font-black tracking-tight tabular-nums sm:text-6xl">
            {formatDurationClock(activeSec)}
          </p>
          <p className="mt-2 text-xs text-[var(--text-muted)] tabular-nums">
            Total elapsed: {formatDurationClock(elapsedSec)}
          </p>

          {(draft.mode === 'demo' || draft.mode === 'gps') && (
            <div className="mt-5 grid grid-cols-3 gap-2.5 text-left">
              <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
                <p className="text-[11px] text-[var(--text-muted)]">
                  Distance ({draft.mode === 'demo' ? 'sim' : 'GPS'})
                </p>
                <p className="mt-0.5 text-base font-bold tabular-nums">
                  {formatDistance(distanceM, units)}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
                <p className="text-[11px] text-[var(--text-muted)]">Avg speed</p>
                <p className="mt-0.5 text-base font-bold tabular-nums">
                  {formatSpeed(avgSpeed, units)}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
                <p className="text-[11px] text-[var(--text-muted)]">
                  {meta.supportsPace ? 'Pace' : 'Current speed'}
                </p>
                <p className="mt-0.5 text-base font-bold tabular-nums">
                  {meta.supportsPace ? formatPace(pace, units) : formatSpeed(curSpeed, units)}
                </p>
              </div>
            </div>
          )}
        </div>

        {route ? (
          <RouteSchematic route={route} mapTilesOptIn={mapTilesOptIn} />
        ) : (
          meta.capability === 'gps-optional' && (
            <p className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-center text-xs text-[var(--text-muted)]">
              Timer-only session — no route map is recorded. Use{' '}
              <strong>Start simulated route demo</strong> or enable <strong>GPS Lab</strong> in
              Settings for route maps.
            </p>
          )
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {draft.state === 'recording' ? (
            <button
              type="button"
              onClick={handlePause}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-3 text-sm font-bold hover:bg-[var(--bg-elevated)]"
            >
              <Pause className="h-4 w-4" aria-hidden="true" />
              Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResume}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-6 py-3 text-sm font-bold text-[var(--btn-primary-text)]"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Resume
            </button>
          )}

          <button
            type="button"
            onClick={handleFinish}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--text-primary)] px-6 py-3 text-sm font-bold text-[var(--bg-canvas)]"
          >
            <Square className="h-4 w-4" aria-hidden="true" />
            Finish & review
          </button>

          <button
            type="button"
            onClick={handleDiscard}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-3 text-sm font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-bg)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Discard
          </button>
        </div>
      </div>
    );
  }

  // Exercise Catalog & Pre-start Panel
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Exercise & Timer</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Choose an activity to start a timestamped workout timer or simulated route.
        </p>
      </div>

      {/* Search & Category Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search exercise catalog"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search activities..."
            className="min-h-11 w-full py-2 pl-9 pr-3 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Activity categories">
          {(['all', 'outdoor', 'indoor', 'other'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              aria-pressed={categoryFilter === cat}
              className={`min-h-10 rounded-xl border px-3.5 text-xs font-semibold capitalize ${
                categoryFilter === cat
                  ? 'border-[var(--btn-primary-bg)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Catalog grid */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:col-span-7">
          {filteredCatalog.map((item) => {
            const selected = item.id === selectedTypeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedTypeId(item.id)}
                aria-pressed={selected}
                className={`flex min-h-14 items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                  selected
                    ? 'border-[var(--btn-primary-bg)] bg-[var(--bg-elevated)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-[var(--btn-primary-bg)]">
                  <ActivityIcon typeId={item.id} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{item.label}</p>
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    {item.capability === 'manual-only'
                      ? 'Manual log only'
                      : item.capability === 'gps-optional'
                        ? 'Timer + optional GPS'
                        : 'Timer / manual'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Pre-start Panel */}
        <aside className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]">
              <ActivityIcon typeId={selectedMeta.id} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold">{selectedMeta.label}</h2>
              <p className="text-xs uppercase tracking-wide text-[var(--text-muted)]">
                {selectedMeta.category}
              </p>
            </div>
          </div>

          {selectedMeta.limitNote && (
            <p className="mt-3 rounded-xl bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-muted)]">
              {selectedMeta.limitNote}
            </p>
          )}

          <div className="mt-4 space-y-2.5">
            {selectedMeta.capability === 'manual-only' ? (
              <button
                type="button"
                onClick={() => onOpenManualLog(selectedMeta.id)}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--btn-primary-text)]"
              >
                Log {selectedMeta.label} manually
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleStartSession('timer')}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--btn-primary-text)]"
                >
                  <Timer className="h-4 w-4" aria-hidden="true" />
                  Start workout timer
                </button>

                {selectedMeta.capability === 'gps-optional' && (
                  <button
                    type="button"
                    onClick={() => handleStartSession('demo')}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
                  >
                    <Navigation className="h-4 w-4 text-[var(--accent-neon)]" aria-hidden="true" />
                    Start simulated route demo
                  </button>
                )}

                {selectedMeta.capability === 'gps-optional' && gpsLabEnabled && !isDemo && (
                  <button
                    type="button"
                    onClick={() => handleStartSession('gps')}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-neon)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-semibold"
                  >
                    <Navigation className="h-4 w-4 text-[var(--accent-neon)]" aria-hidden="true" />
                    Start live foreground GPS (Lab)
                  </button>
                )}
              </>
            )}
          </div>

          <p className="mt-4 text-[11px] text-[var(--text-muted)]">
            Timer uses wall-clock timestamps and pauses if the tab is hidden. No location permission
            is requested unless you explicitly enable and start the GPS Lab.
          </p>
        </aside>
      </div>

      {/* Weekly Active-Minute Goal (moved to Exercise tab) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-base font-bold">Weekly active-minute goal</h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Set your rolling 7-day movement target.
        </p>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const val = Number(goalText);
            const err = validateGoalMinutes(val);
            if (err) {
              setGoalErr(err);
              return;
            }
            setGoalErr(null);
            setSavingGoal(true);
            try {
              await onUpdateGoal(val);
            } catch (error) {
              setGoalErr(error instanceof Error ? error.message : 'Failed to save goal.');
            } finally {
              setSavingGoal(false);
            }
          }}
          className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label htmlFor="exercise-goal" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Minutes per rolling 7-day window
            </label>
            <input
              id="exercise-goal"
              type="text"
              inputMode="numeric"
              value={goalText}
              onChange={(e) => setGoalText(e.target.value)}
              className="min-h-11 w-full px-3 py-2 tabular-nums"
            />
          </div>
          <button
            type="submit"
            disabled={savingGoal}
            className="min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2 text-sm font-semibold text-[var(--btn-primary-text)] disabled:opacity-60"
          >
            {savingGoal ? 'Saving...' : 'Save goal'}
          </button>
        </form>

        {goalErr && (
          <p role="alert" className="mt-2 text-xs font-medium text-[var(--status-error)]">
            {goalErr}
          </p>
        )}

        {(() => {
          const parsed = Number(goalText);
          const advisory =
            !isDemo && Number.isFinite(parsed) && parsed > 0
              ? evaluateAgeAdvisory(age, parsed, 'goal')
              : null;
          if (!advisory) return null;
          return (
            <div
              role="status"
              className={`mt-3 rounded-xl border p-3 text-xs ${
                advisory.level === 'caution'
                  ? 'border-[var(--accent-neon)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
              }`}
            >
              <p className="font-bold">{advisory.title}</p>
              <p className="mt-0.5">{advisory.message}</p>
            </div>
          );
        })()}
      </section>
    </div>
  );
}
