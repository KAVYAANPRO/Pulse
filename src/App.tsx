import { useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  BarChart3,
  Clock,
  Home,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle,
  Search,
  Settings as SettingsIcon,
  Sparkles,
  Sun,
  Trophy,
  Monitor,
} from 'lucide-react';
import { ActivityFormModal } from './components/ActivityFormModal';
import { CinematicReplay } from './components/CinematicReplay';
import { CommandPalette } from './components/CommandPalette';
import { GuidedDemoTour, type TourStep } from './components/GuidedDemoTour';
import { ModalDialog } from './components/ModalDialog';
import { PulseLogo } from './components/PulseLogo';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';
import { WelcomeProfileModal } from './components/WelcomeProfileModal';
import { buildSyntheticDemoRoute } from './data/demo';
import {
  buildExportJson,
  clearSessionDraft,
  deleteActivityAndRoute,
  deleteAllWorkspaceData,
  deleteRoute,
  getRouteById,
  importBackupJson,
  loadWorkspaceData,
  readStoredPreferences,
  resetDemoWorkspace,
  saveActivity,
  saveGoal,
  saveRoute,
  saveSessionDraft,
  writeStoredPreferences,
} from './data/repositories';
import { computeGoalAlert, computeInactivityAlert } from './domain/alerts';
import { getActivityType } from './domain/catalog';
import { formatReadableDate, getTodayLocalDate } from './domain/dates';
import { computeWeeklySummary } from './domain/metrics';
import { hasAnyLiveWrap } from './domain/wrappedSchedule';
import type { Activity, Route, SessionDraft, Settings, ThemePreference } from './domain/types';
import { HistoryView } from './features/activities/HistoryView';
import { LoginView, type AuthUser } from './features/auth/LoginView';
import { PulseCoachView } from './features/coach/PulseCoachView';
import { PulseWrappedModal } from './features/wrapped/PulseWrappedModal';
import { HomeView } from './features/dashboard/HomeView';
import { ExerciseView } from './features/exercise/ExerciseView';
import { InsightsView } from './features/insights/InsightsView';
import { LandingView } from './features/landing/LandingView';
import { SettingsView } from './features/settings/SettingsView';

type NavTab = 'home' | 'exercise' | 'history' | 'insights' | 'coach' | 'settings';
type AppScreen = 'landing' | 'login' | 'app';

const AUTH_USER_KEY = 'pulse_auth_user_v1';

function readStoredAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function App() {
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [tab, setTab] = useState<NavTab>('home');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [replayState, setReplayState] = useState<{ route: Route; title: string } | null>(null);
  const [guidedTourActive, setGuidedTourActive] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => readStoredAuthUser());

  const navigateWithMorph = useCallback((update: () => void, focusMain = false) => {
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };
    if (!doc.startViewTransition) {
      update();
      if (focusMain) document.getElementById('main-content')?.focus();
      return;
    }
    const transition = doc.startViewTransition(() => {
      flushSync(update);
    });
    if (focusMain) {
      transition.finished.finally(() => {
        document.getElementById('main-content')?.focus();
      });
    }
  }, []);
  const [settings, setSettings] = useState<Settings>(() => readStoredPreferences());
  const [todayStr, setTodayStr] = useState<string>(() => getTodayLocalDate());

  const [activities, setActivities] = useState<Activity[]>([]);
  const [goalMinutes, setGoalMinutes] = useState<number>(150);
  const [draft, setDraft] = useState<SessionDraft | null>(null);
  const [draftRoute, setDraftRoute] = useState<Route | null>(null);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);

  // Modals & notifications
  const [formOpen, setFormOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [defaultLogTypeId, setDefaultLogTypeId] = useState('walking');
  const [deleteTarget, setDeleteTarget] = useState<Activity | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [studyBreakBanner, setStudyBreakBanner] = useState(false);

  const notify = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ id: crypto.randomUUID(), kind, text });
  }, []);

  // Global Ctrl+K / Cmd+K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Apply theme attribute to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', settings.theme);
    }
  }, [settings.theme]);

  // Load workspace from IndexedDB
  const refreshWorkspace = useCallback(async (isDemo: boolean, showSkeleton = false) => {
    if (showSkeleton) setLoading(true);
    setStorageError(null);
    try {
      const data = await loadWorkspaceData(isDemo);
      setActivities(data.activities);
      setGoalMinutes(data.goal.weeklyMinutes);
      setDraft(data.draft);
      if (data.draft?.routeId) {
        const r = await getRouteById(isDemo, data.draft.routeId);
        setDraftRoute(r ?? null);
      } else {
        setDraftRoute(null);
      }
    } catch {
      setStorageError(
        'Browser storage (IndexedDB) is unavailable or blocked. Changes may not persist.',
      );
    } finally {
      if (showSkeleton) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshWorkspace(settings.demo, true);
  }, [settings.demo, refreshWorkspace]);

  // Recompute todayStr on visibility regain and local midnight
  useEffect(() => {
    const syncDate = () => {
      const latest = getTodayLocalDate();
      setTodayStr((prev) => (prev !== latest ? latest : prev));
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncDate();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(syncDate, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, []);

  // Optional in-app study-break reminder
  useEffect(() => {
    if (!settings.studyBreakEnabled) {
      setStudyBreakBanner(false);
      return;
    }
    const ms = Math.max(1, settings.studyBreakIntervalMin) * 60_000;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setStudyBreakBanner(true);
      }
    }, ms);
    return () => window.clearInterval(id);
  }, [settings.studyBreakEnabled, settings.studyBreakIntervalMin]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      writeStoredPreferences(next);
      return next;
    });
  }, []);

  const applyThemeWithWave = useCallback(
    (nextTheme: ThemePreference, origin?: { x: number; y: number }) => {
      const root = document.documentElement;
      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> };
      };
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (!doc.startViewTransition || prefersReduced) {
        updateSettings({ theme: nextTheme });
        return;
      }

      const xPct = origin
        ? `${Math.round((origin.x / window.innerWidth) * 100)}%`
        : '96%';
      const yPct = origin
        ? `${Math.round((origin.y / window.innerHeight) * 100)}%`
        : '4%';
      root.style.setProperty('--wipe-x', xPct);
      root.style.setProperty('--wipe-y', yPct);
      root.classList.add('theme-wipe');

      const transition = doc.startViewTransition(() => {
        flushSync(() => {
          updateSettings({ theme: nextTheme });
          if (nextTheme === 'system') {
            root.removeAttribute('data-theme');
          } else {
            root.setAttribute('data-theme', nextTheme);
          }
        });
      });

      transition.finished.finally(() => {
        root.classList.remove('theme-wipe');
      });
    },
    [updateSettings],
  );

  const cycleTheme = (e?: React.MouseEvent<HTMLElement>) => {
    const order: ThemePreference[] = ['system', 'light', 'dark'];
    const idx = order.indexOf(settings.theme);
    const next = order[(idx + 1) % order.length] ?? 'system';
    const rect = e?.currentTarget?.getBoundingClientRect();
    const origin = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : undefined;
    applyThemeWithWave(next, origin);
  };

  const wrapIsLive = useMemo(() => hasAnyLiveWrap(todayStr), [todayStr]);
  const summary = useMemo(
    () => computeWeeklySummary(activities, goalMinutes, todayStr),
    [activities, goalMinutes, todayStr],
  );
  const inactivityAlert = useMemo(
    () => computeInactivityAlert(activities, todayStr),
    [activities, todayStr],
  );
  const goalAlert = useMemo(
    () => computeGoalAlert(summary.totalMinutes, summary.goalMinutes),
    [summary.totalMinutes, summary.goalMinutes],
  );

  const handleSaveActivity = async (activity: Activity, route?: Route) => {
    await saveActivity(settings.demo, activity, route);
    setDraft(null);
    setDraftRoute(null);
    await refreshWorkspace(settings.demo);
    notify('success', editingActivity ? 'Activity updated.' : 'Activity saved.');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteActivityAndRoute(settings.demo, deleteTarget.id);
      setDeleteTarget(null);
      await refreshWorkspace(settings.demo);
      notify('success', 'Activity deleted.');
    } catch {
      notify('error', 'Failed to delete activity.');
    }
  };

  const handleUpdateGoal = async (minutes: number) => {
    const updated = await saveGoal(settings.demo, minutes);
    setGoalMinutes(updated.weeklyMinutes);
    notify('success', `Weekly goal set to ${updated.weeklyMinutes} min.`);
  };

  const handleReplayActivity = useCallback(
    async (act: Activity) => {
      if (!act.routeId) return;
      const r = await getRouteById(settings.demo, act.routeId);
      if (r) {
        setReplayState({
          route: r,
          title: `${getActivityType(act.typeId).label} · ${formatReadableDate(act.date)}`,
        });
      } else {
        notify('error', 'Route data not found for this entry.');
      }
    },
    [settings.demo, notify],
  );

  const launchGuidedDemo = useCallback(() => {
    updateSettings({ demo: true });
    setScreen('app');
    setTab('home');
    setReplayState(null);
    setWrappedOpen(false);
    setFormOpen(false);
    setGuidedTourActive(true);
  }, [updateSettings]);

  const closeGuidedTour = useCallback(() => {
    setGuidedTourActive(false);
    setReplayState(null);
    setWrappedOpen(false);
    setTab('home');
  }, []);

  const tourSteps = useMemo<TourStep[]>(
    () => [
      {
        title: '1. Bento Weekly Dashboard',
        caption: 'Rolling 7-day progress ring, distinct active days, and live alerts.',
        voiceText:
          'Welcome to PULSE. Your rolling seven-day movement ring, active days, and goals — all offline-first.',
        targetSelector: '[data-tour="weekly-ring"]',
        prepare: () => {
          setTab('home');
          setReplayState(null);
          setWrappedOpen(false);
        },
        durationMs: 4200,
      },
      {
        title: '2. PULSE Intelligence',
        caption: 'Surfaces your highest-energy activities and weekly rhythm automatically.',
        voiceText:
          'PULSE Intelligence automatically discovers what boosts your energy most and your strongest weekday rhythm.',
        targetSelector: '[data-tour="pulse-intelligence"]',
        durationMs: 4200,
      },
      {
        title: '3. Searchable Activity History',
        caption: 'Filter by activity type, date range, or notes without altering dashboard totals.',
        voiceText:
          'In History, search and filter your complete activity log with instant reactive updates.',
        targetSelector: '[data-tour="nav-history"]',
        onClickAction: () => navigateWithMorph(() => setTab('history')),
        durationMs: 4000,
      },
      {
        title: '4. Energy Lens & 28-Day Calendar',
        caption: 'Compare post-session energy ratings and inspect any day in the last 4 weeks.',
        voiceText:
          'Insights reveals your Energy Lens comparisons, weekly trends, and a neutral twenty-eight-day calendar.',
        targetSelector: '[data-tour="nav-insights"]',
        onClickAction: () => navigateWithMorph(() => setTab('insights')),
        durationMs: 4200,
      },
      {
        title: '5. Exercise Catalog & Smart Timer',
        caption: '16 activities with wall-clock timing, GPS auto-pause, and 1 km voice splits.',
        voiceText:
          'Exercise gives you sixteen activities with wall-clock timing, GPS auto-pause, and spoken kilometer splits.',
        targetSelector: '[data-tour="exercise-nav"]',
        onClickAction: () => navigateWithMorph(() => setTab('exercise')),
        durationMs: 4200,
      },
      {
        title: '6. Personalized PULSE AI Coach',
        caption: 'Trained on your full-year history and WHO/CDC age guidelines after sign-in.',
        voiceText:
          'Sign in anytime to unlock PULSE AI Coach, personalized to your full history and age-group guidelines.',
        targetSelector: '[data-tour="nav-coach"]',
        onClickAction: () => navigateWithMorph(() => setTab('coach')),
        durationMs: 4200,
      },
      {
        title: '7. PULSE Wrapped',
        caption: 'Weekly, monthly, and yearly animated recaps with Instagram-ready PNG export.',
        voiceText:
          'Here is PULSE Wrapped: interactive weekly, monthly, and yearly recaps ready to download and share.',
        targetSelector: '[data-tour="wrapped-btn"]',
        onClickAction: () => {
          setReplayState(null);
          setWrappedOpen(true);
        },
        durationMs: 4600,
      },
      {
        title: '8. Finale: 3D Cinematic Workout Replay',
        caption: 'Watch your fictional campus route come alive in 3D with live speed and distance.',
        voiceText:
          'And our signature finale: 3D Cinematic Workout Replay. Watch your route come alive with real-time speed and distance.',
        targetSelector: '[data-tour="wrapped-btn"]',
        onClickAction: () => {
          setWrappedOpen(false);
          const demoRoute = buildSyntheticDemoRoute('tour-demo-route', Date.now() - 1_200_000);
          setReplayState({ route: demoRoute, title: 'Simulated Campus Loop' });
        },
        durationMs: 5500,
      },
    ],
    [navigateWithMorph],
  );

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'exercise', label: 'Exercise', icon: PlayCircle },
    { id: 'history', label: 'History', icon: Clock },
    { id: 'insights', label: 'Insights', icon: BarChart3 },
    { id: 'coach', label: 'AI Coach', icon: Sparkles },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  if (screen === 'landing') {
    return (
      <LandingView
        onEnterApp={() => {
          updateSettings({ demo: false });
          navigateWithMorph(() => {
            setScreen('app');
            if (!settings.profilePrompted) {
              setWelcomeOpen(true);
            }
          });
        }}
        onEnterDemo={() => {
          updateSettings({ demo: true });
          navigateWithMorph(() => setScreen('app'));
        }}
        onStartGuidedDemo={launchGuidedDemo}
        onOpenLogin={() => navigateWithMorph(() => setScreen('login'))}
      />
    );
  }

  if (screen === 'login') {
    return (
      <LoginView
        onBackToLanding={() => navigateWithMorph(() => setScreen('landing'))}
        onContinueLocal={() => {
          navigateWithMorph(() => setScreen('app'));
        }}
        onAuthSuccess={(user, perms) => {
          setAuthUser(user);
          try {
            localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
          } catch {
            // Ignore storage errors
          }
          updateSettings({
            displayName: user.name ?? settings.displayName,
            age: user.age ?? settings.age,
            profilePrompted: true,
            gpsLabEnabled: perms.gpsLabEnabled || settings.gpsLabEnabled,
            studyBreakEnabled: perms.studyBreakEnabled,
          });
          navigateWithMorph(() => {
            setScreen('app');
            setTab('coach');
          });
          notify('success', `Signed in as ${user.name ?? user.email}. AI Coach unlocked.`);
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:flex">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to content
      </a>

      {/* Desktop Sidebar (collapsible) */}
      {sidebarOpen && (
        <aside className="hidden w-60 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:flex">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3.5">
            <button
              type="button"
              onClick={() => navigateWithMorph(() => setScreen('landing'))}
              className="flex items-center gap-2.5 text-left hover:opacity-90"
            >
              <PulseLogo className="h-9 w-9" />
              <div>
                <span className="block text-base font-black tracking-tight">PULSE</span>
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  Activity Journal
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Primary" className="flex-1 space-y-1 p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-tour={
                    item.id === 'exercise'
                      ? 'exercise-nav'
                      : item.id === 'history'
                        ? 'nav-history'
                        : item.id === 'insights'
                          ? 'nav-insights'
                          : item.id === 'coach'
                            ? 'nav-coach'
                            : undefined
                  }
                  onClick={() => navigateWithMorph(() => setTab(item.id), true)}
                  aria-current={active ? 'page' : undefined}
                  style={active ? { viewTransitionName: 'pulse-nav-pill' } : undefined}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-[var(--border-subtle)] p-4 text-xs text-[var(--text-muted)]">
            <p className="font-semibold text-[var(--text-primary)]">
              {settings.demo ? 'Demo Workspace' : 'Personal Workspace'}
            </p>
            <p className="mt-0.5">Local-first IndexedDB storage</p>
          </div>
        </aside>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <PulseLogo className="h-8 w-8" />
            <span className="font-black tracking-tight">PULSE</span>
          </div>

          <div className="hidden items-center gap-2.5 lg:flex">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]"
              >
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              {formatReadableDate(todayStr)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command search (Ctrl+K)"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold sm:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              data-tour="wrapped-btn"
              onClick={() => setWrappedOpen(true)}
              aria-label="Open PULSE Wrapped"
              className={`hidden min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors sm:inline-flex ${
                wrapIsLive
                  ? 'border-[var(--accent-neon)] bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)] ring-1 ring-[var(--accent-neon)]'
                  : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 text-[var(--accent-neon)]" aria-hidden="true" />
              Wrapped
              {wrapIsLive && (
                <span className="rounded-full bg-[var(--btn-primary-bg)] px-1.5 py-0.5 text-[9px] font-black text-[var(--btn-primary-text)]">
                  LIVE
                </span>
              )}
            </button>

            {settings.demo ? (
              <span className="rounded-full border border-[var(--accent-neon)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-bold text-[var(--btn-primary-bg)]">
                FICTIONAL DEMO
              </span>
            ) : (
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
                PERSONAL
              </span>
            )}

            <button
              type="button"
              onClick={(e) => cycleTheme(e)}
              aria-label={`Theme: ${settings.theme}. Click to switch.`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
            >
              {settings.theme === 'dark' ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : settings.theme === 'light' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Monitor className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="capitalize">{settings.theme}</span>
            </button>
          </div>
        </header>

        {/* Optional Study-Break Banner */}
        {studyBreakBanner && (
          <div
            role="status"
            className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent-neon)] bg-[var(--bg-elevated)] px-4 py-3 text-sm sm:mx-6"
          >
            <span>
              <strong>Study break reminder:</strong> Consider a 5-minute stretch or walk when
              ready.
            </span>
            <button
              type="button"
              onClick={() => setStudyBreakBanner(false)}
              className="min-h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Storage Error Banner */}
        {storageError && (
          <div
            role="alert"
            className="mx-4 mt-4 rounded-2xl border border-[var(--status-error)] bg-[var(--status-error-bg)] px-4 py-3 text-sm font-medium text-[var(--status-error)] sm:mx-6"
          >
            {storageError}
          </div>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="pulse-main-view mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 outline-none sm:px-6"
        >
          {loading ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading workspace">
              <div className="h-10 w-64 animate-pulse rounded-xl bg-[var(--border-subtle)]" />
              <div className="h-44 animate-pulse rounded-2xl bg-[var(--border-subtle)]" />
            </div>
          ) : (
            <>
              {tab === 'home' && (
                <HomeView
                  summary={summary}
                  inactivityAlert={inactivityAlert}
                  goalAlert={goalAlert}
                  activities={activities}
                  isDemo={settings.demo}
                  displayName={settings.displayName}
                  age={settings.age}
                  todayStr={todayStr}
                  onOpenLogModal={() => {
                    setEditingActivity(null);
                    setDefaultLogTypeId('walking');
                    setFormOpen(true);
                  }}
                  onGoToExercise={() => navigateWithMorph(() => setTab('exercise'), true)}
                  onOpenCoach={() => navigateWithMorph(() => setTab('coach'), true)}
                  onOpenWrapped={() => setWrappedOpen(true)}
                  onReplayRoute={(act) => void handleReplayActivity(act)}
                  onEditActivity={(act) => {
                    setEditingActivity(act);
                    setFormOpen(true);
                  }}
                  onDeleteActivity={(act) => setDeleteTarget(act)}
                  onQuickUpdateGoal={handleUpdateGoal}
                />
              )}

              {tab === 'exercise' && (
                <ExerciseView
                  isDemo={settings.demo}
                  gpsLabEnabled={settings.gpsLabEnabled}
                  mapTilesOptIn={settings.mapTilesOptIn}
                  units={settings.units}
                  goalMinutes={goalMinutes}
                  age={settings.age}
                  initialDraft={draft}
                  initialRoute={draftRoute}
                  onUpdateGoal={handleUpdateGoal}
                  onSaveDraft={async (d) => {
                    await saveSessionDraft(settings.demo, d);
                    setDraft(d);
                  }}
                  onClearDraft={async (id) => {
                    await clearSessionDraft(settings.demo, id);
                    setDraft(null);
                    setDraftRoute(null);
                  }}
                  onSaveRoute={(r) => saveRoute(settings.demo, r)}
                  onDeleteRoute={(id) => deleteRoute(settings.demo, id)}
                  onCompleteSave={handleSaveActivity}
                  onOpenManualLog={(typeId) => {
                    setEditingActivity(null);
                    setDefaultLogTypeId(typeId);
                    setFormOpen(true);
                  }}
                />
              )}

              {tab === 'history' && (
                <HistoryView
                  activities={activities}
                  units={settings.units}
                  onReplayRoute={(act) => void handleReplayActivity(act)}
                  onEditActivity={(act) => {
                    setEditingActivity(act);
                    setFormOpen(true);
                  }}
                  onDeleteActivity={(act) => setDeleteTarget(act)}
                  onOpenLogModal={() => {
                    setEditingActivity(null);
                    setDefaultLogTypeId('walking');
                    setFormOpen(true);
                  }}
                />
              )}

              {tab === 'insights' && (
                <InsightsView
                  activities={activities}
                  summary={summary}
                  todayStr={todayStr}
                  onApplyGoal={handleUpdateGoal}
                />
              )}

              {tab === 'coach' && (
                <PulseCoachView
                  isSignedIn={Boolean(authUser)}
                  userName={authUser?.name ?? settings.displayName}
                  age={authUser?.age ?? settings.age}
                  goalMinutes={goalMinutes}
                  todayStr={todayStr}
                  units={settings.units}
                  activities={activities}
                  onOpenLogin={() => navigateWithMorph(() => setScreen('login'))}
                />
              )}

              {tab === 'settings' && (
                <SettingsView
                  settings={settings}
                  isSignedIn={Boolean(authUser)}
                  onSignOut={() => {
                    setAuthUser(null);
                    try {
                      localStorage.removeItem(AUTH_USER_KEY);
                      localStorage.removeItem('pulse_auth_token');
                    } catch {
                      // Ignore
                    }
                    notify('success', 'Signed out. Core local journal remains active.');
                  }}
                  onUpdateSettings={(patch) => {
                    if (patch.theme) {
                      const { theme, ...rest } = patch;
                      if (Object.keys(rest).length > 0) updateSettings(rest);
                      applyThemeWithWave(theme);
                    } else {
                      updateSettings(patch);
                    }
                  }}
                  onResetDemo={async () => {
                    await resetDemoWorkspace(todayStr);
                    await refreshWorkspace(true);
                  }}
                  onDeleteAll={async () => {
                    await deleteAllWorkspaceData(settings.demo);
                    await refreshWorkspace(settings.demo);
                  }}
                  onExportJson={() => buildExportJson(settings.demo)}
                  onImportJson={async (raw) => {
                    const res = await importBackupJson(settings.demo, raw);
                    await refreshWorkspace(settings.demo);
                    return res;
                  }}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateWithMorph(() => setTab(item.id), true)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                active ? 'text-[var(--btn-primary-bg)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Add / Edit Activity Modal */}
      <ActivityFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingActivity(null);
        }}
        initialActivity={editingActivity}
        defaultTypeId={defaultLogTypeId}
        isDemo={settings.demo}
        onSave={handleSaveActivity}
      />

      {/* Delete Confirmation Dialog */}
      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete activity?"
      >
        {deleteTarget && (
          <div>
            <p className="text-sm text-[var(--text-muted)]">
              Remove{' '}
              <strong className="text-[var(--text-primary)]">
                {getActivityType(deleteTarget.typeId).label}
              </strong>{' '}
              on {formatReadableDate(deleteTarget.date)}? This updates all weekly totals and
              alerts immediately.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                autoFocus
                onClick={() => setDeleteTarget(null)}
                className="min-h-11 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-11 rounded-xl bg-[var(--status-error)] px-4 py-2 text-sm font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      <WelcomeProfileModal
        open={welcomeOpen}
        initialName={settings.displayName}
        initialAge={settings.age}
        onSave={({ displayName, age }) => {
          updateSettings({ displayName, age, profilePrompted: true });
          setWelcomeOpen(false);
        }}
        onSkip={() => {
          updateSettings({ profilePrompted: true });
          setWelcomeOpen(false);
        }}
      />

      {/* Cinematic Workout Replay Overlay (z-50 so Guided Tour Exit at z-100 stays clickable) */}
      {replayState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Workout Route Replay"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReplayState(null);
          }}
        >
          <div className="w-full max-w-2xl rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h1 className="text-lg font-extrabold">Workout Route Replay</h1>
              <button
                type="button"
                onClick={() => setReplayState(null)}
                className="min-h-9 rounded-xl border border-[var(--border-subtle)] px-3 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
              >
                Close
              </button>
            </div>
            <CinematicReplay
              route={replayState.route}
              units={settings.units}
              title={replayState.title}
            />
          </div>
        </div>
      )}

      {/* PULSE Wrapped Story Modal */}
      <PulseWrappedModal
        open={wrappedOpen}
        onClose={() => setWrappedOpen(false)}
        activities={activities}
        todayStr={todayStr}
        units={settings.units}
        isDemo={settings.demo}
      />

      {/* Global Command Palette */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        activities={activities}
        theme={settings.theme}
        onLogActivity={() => {
          setEditingActivity(null);
          setDefaultLogTypeId('walking');
          setFormOpen(true);
        }}
        onStartActivity={() => {
          navigateWithMorph(() => setTab('exercise'), true);
        }}
        onOpenWrapped={() => setWrappedOpen(true)}
        onOpenCoach={() => navigateWithMorph(() => setTab('coach'), true)}
        onOpenHistory={() => navigateWithMorph(() => setTab('history'), true)}
        onLaunchGuidedDemo={launchGuidedDemo}
        onCycleTheme={cycleTheme}
      />

      {/* Autonomous Keynote Guided Tour */}
      <GuidedDemoTour
        active={guidedTourActive}
        steps={tourSteps}
        onClose={closeGuidedTour}
      />
    </div>
  );
}
