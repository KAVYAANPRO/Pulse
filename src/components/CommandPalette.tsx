import { useMemo, useState } from 'react';
import {
  Activity as ActivityIcon,
  ArrowRight,
  Clock,
  Moon,
  Play,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trophy,
} from 'lucide-react';
import { ACTIVITY_CATALOG, getActivityType } from '../domain/catalog';
import { formatReadableDate } from '../domain/dates';
import { formatMinutesDisplay, sortActivitiesNewestFirst } from '../domain/metrics';
import type { Activity, ThemePreference } from '../domain/types';
import { ModalDialog } from './ModalDialog';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  activities: Activity[];
  theme: ThemePreference;
  onLogActivity: () => void;
  onStartActivity: (typeId?: string) => void;
  onOpenWrapped: () => void;
  onOpenCoach: () => void;
  onOpenHistory: () => void;
  onLaunchGuidedDemo: () => void;
  onCycleTheme: () => void;
}

export function CommandPalette({
  open,
  onClose,
  activities,
  theme,
  onLogActivity,
  onStartActivity,
  onOpenWrapped,
  onOpenCoach,
  onOpenHistory,
  onLaunchGuidedDemo,
  onCycleTheme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  const quickActions = useMemo(
    () => [
      {
        id: 'log',
        label: 'Log an activity',
        hint: 'Manual entry',
        icon: Plus,
        run: () => {
          onClose();
          onLogActivity();
        },
      },
      {
        id: 'start',
        label: 'Start an activity timer',
        hint: 'Exercise tab',
        icon: Play,
        run: () => {
          onClose();
          onStartActivity();
        },
      },
      {
        id: 'wrapped',
        label: 'Open PULSE Wrapped',
        hint: 'Weekly / Monthly / Yearly recap',
        icon: Trophy,
        run: () => {
          onClose();
          onOpenWrapped();
        },
      },
      {
        id: 'coach',
        label: 'Ask PULSE Intelligence (AI Coach)',
        hint: 'Personalized insights',
        icon: Sparkles,
        run: () => {
          onClose();
          onOpenCoach();
        },
      },
      {
        id: 'history',
        label: 'Search activity history',
        hint: `${activities.length} entries`,
        icon: Clock,
        run: () => {
          onClose();
          onOpenHistory();
        },
      },
      {
        id: 'demo',
        label: 'Launch Interactive Guided Demo',
        hint: 'Autonomous keynote tour',
        icon: Play,
        run: () => {
          onClose();
          onLaunchGuidedDemo();
        },
      },
      {
        id: 'theme',
        label: `Switch appearance (current: ${theme})`,
        hint: 'Light / Dark / System',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => {
          onCycleTheme();
        },
      },
    ],
    [
      activities.length,
      onClose,
      onCycleTheme,
      onLaunchGuidedDemo,
      onLogActivity,
      onOpenCoach,
      onOpenHistory,
      onOpenWrapped,
      onStartActivity,
      theme,
    ],
  );

  const q = query.trim().toLowerCase();
  const filteredActions = quickActions.filter((a) => !q || a.label.toLowerCase().includes(q));
  const filteredExercises = q
    ? ACTIVITY_CATALOG.filter((e) => e.label.toLowerCase().includes(q)).slice(0, 5)
    : [];
  const filteredHistory = q
    ? sortActivitiesNewestFirst(activities)
        .filter((a) => {
          const lbl = getActivityType(a.typeId).label.toLowerCase();
          return lbl.includes(q) || (a.note ?? '').toLowerCase().includes(q);
        })
        .slice(0, 4)
    : [];

  return (
    <ModalDialog open={open} onClose={onClose} title="Command & Quick Search (Ctrl+K)">
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises, history, or quick actions..."
            className="min-h-11 w-full py-2 pl-9 pr-3 text-sm"
          />
        </div>

        {filteredActions.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Quick Actions
            </p>
            <div className="space-y-1">
              {filteredActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={act.run}
                    className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--bg-elevated)]"
                  >
                    <span className="flex items-center gap-2.5 font-semibold">
                      <Icon className="h-4 w-4 text-[var(--accent-neon)]" aria-hidden="true" />
                      {act.label}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">{act.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {filteredExercises.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Exercises
            </p>
            <div className="space-y-1">
              {filteredExercises.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartActivity(ex.id);
                  }}
                  className="flex min-h-10 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--bg-elevated)]"
                >
                  <span className="flex items-center gap-2.5 font-medium">
                    <ActivityIcon className="h-4 w-4 text-[var(--accent-neon)]" aria-hidden="true" />
                    Start {ex.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredHistory.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Matching History
            </p>
            <div className="space-y-1">
              {filteredHistory.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenHistory();
                  }}
                  className="flex min-h-10 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-[var(--bg-elevated)]"
                >
                  <span className="font-semibold">
                    {getActivityType(h.typeId).label} · {formatMinutesDisplay(h.durationSeconds / 60)}m
                  </span>
                  <span className="text-[var(--text-muted)]">{formatReadableDate(h.date)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
