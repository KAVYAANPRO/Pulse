import { useMemo, useState } from 'react';
import { CalendarClock, ChevronLeft, ChevronRight, Download, Lock, Sparkles, X } from 'lucide-react';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { getActivityType } from '../../domain/catalog';
import { addCalendarDays, parseLocalDate } from '../../domain/dates';
import { formatMinutesDisplay } from '../../domain/metrics';
import { formatDistance } from '../../domain/routeMath';
import type { Activity, UnitSystem } from '../../domain/types';
import { getWrapAvailability, type WrapPeriod } from '../../domain/wrappedSchedule';

interface PulseWrappedModalProps {
  open: boolean;
  onClose: () => void;
  activities: Activity[];
  todayStr: string;
  units: UnitSystem;
  isDemo: boolean;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function PulseWrappedModal({
  open,
  onClose,
  activities,
  todayStr,
  units,
  isDemo,
}: PulseWrappedModalProps) {
  const [period, setPeriod] = useState<WrapPeriod>('weekly');
  const [slide, setSlide] = useState(0);

  const availability = useMemo(() => getWrapAvailability(todayStr), [todayStr]);
  const activeAvail = availability[period];
  const isLocked = !isDemo && !activeAvail.unlocked;

  const stats = useMemo(() => {
    const startBound =
      period === 'weekly'
        ? addCalendarDays(todayStr, -6)
        : period === 'monthly'
          ? `${todayStr.slice(0, 7)}-01`
          : `${todayStr.slice(0, 4)}-01-01`;

    const scoped = activities.filter((a) => a.date >= startBound && a.date <= todayStr);
    const totalMinutes = scoped.reduce((s, a) => s + a.durationSeconds / 60, 0);
    const totalDistanceM = scoped.reduce((s, a) => s + (a.distanceM ?? 0), 0);
    const uniqueDays = new Set(scoped.map((a) => a.date)).size;
    const avgEnergy =
      scoped.length > 0 ? scoped.reduce((s, a) => s + a.energy, 0) / scoped.length : null;

    const byType = new Map<string, { minutes: number; count: number; energySum: number }>();
    const byWeekday = new Array<number>(7).fill(0);

    for (const a of scoped) {
      const mins = a.durationSeconds / 60;
      const prev = byType.get(a.typeId);
      if (prev) {
        prev.minutes += mins;
        prev.count += 1;
        prev.energySum += a.energy;
      } else {
        byType.set(a.typeId, { minutes: mins, count: 1, energySum: a.energy });
      }
      const d = parseLocalDate(a.date);
      if (d) {
        byWeekday[d.getDay()] = (byWeekday[d.getDay()] ?? 0) + mins;
      }
    }

    const sortedTypes = Array.from(byType.entries())
      .map(([typeId, v]) => ({
        typeId,
        label: getActivityType(typeId).label,
        minutes: v.minutes,
        count: v.count,
        avgEnergy: v.energySum / v.count,
      }))
      .sort((a, b) => b.minutes - a.minutes);

    let peakWeekdayIdx = 0;
    let peakWeekdayMin = 0;
    byWeekday.forEach((m, idx) => {
      if (m > peakWeekdayMin) {
        peakWeekdayMin = m;
        peakWeekdayIdx = idx;
      }
    });

    return {
      count: scoped.length,
      totalMinutes,
      totalDistanceM,
      uniqueDays,
      avgEnergy,
      topType: sortedTypes[0] ?? null,
      sortedTypes: sortedTypes.slice(0, 4),
      peakWeekday: peakWeekdayMin > 0 ? WEEKDAYS[peakWeekdayIdx] : null,
      peakWeekdayMin,
    };
  }, [activities, period, todayStr]);

  const periodLabel =
    period === 'weekly' ? 'This Week' : period === 'monthly' ? 'This Month' : `Year ${todayStr.slice(0, 4)}`;

  const downloadInstagramCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Dark editorial gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#101012');
    grad.addColorStop(0.55, '#19191D');
    grad.addColorStop(1, '#2B1508');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Accent glow circle
    ctx.fillStyle = 'rgba(255, 101, 0, 0.14)';
    ctx.beginPath();
    ctx.arc(880, 220, 260, 0, Math.PI * 2);
    ctx.fill();

    // Header
    ctx.fillStyle = '#FF7417';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`PULSE WRAPPED · ${periodLabel.toUpperCase()}`, 84, 120);

    if (isDemo) {
      ctx.fillStyle = '#B4B4BD';
      ctx.font = '600 24px system-ui, sans-serif';
      ctx.fillText('FICTIONAL DEMO SNAPSHOT', 84, 165);
    }

    // Hero metric
    ctx.fillStyle = '#F7F7F8';
    ctx.font = '900 168px system-ui, sans-serif';
    ctx.fillText(`${Math.round(stats.totalMinutes)}`, 84, 410);
    ctx.fillStyle = '#FF7417';
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText('ACTIVE MINUTES', 84, 470);

    // Secondary metrics
    ctx.fillStyle = '#B4B4BD';
    ctx.font = '600 32px system-ui, sans-serif';
    ctx.fillText(`Sessions: ${stats.count}   ·   Active Days: ${stats.uniqueDays}`, 84, 580);
    if (stats.totalDistanceM > 0) {
      ctx.fillText(`Distance: ${formatDistance(stats.totalDistanceM, units)}`, 84, 635);
    }

    // Top activity box
    ctx.fillStyle = '#242429';
    ctx.fillRect(84, 720, 912, 260);
    ctx.fillStyle = '#FF7417';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('TOP ACTIVITY', 130, 790);
    ctx.fillStyle = '#F7F7F8';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText(stats.topType ? stats.topType.label : 'No sessions yet', 130, 875);
    ctx.fillStyle = '#B4B4BD';
    ctx.font = '600 30px system-ui, sans-serif';
    ctx.fillText(
      stats.avgEnergy !== null ? `Average Energy: ${stats.avgEnergy.toFixed(1)} / 5` : 'Move. Understand. Thrive.',
      130,
      935,
    );

    // Footer
    ctx.fillStyle = '#B4B4BD';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.fillText('PULSE — Move. Understand. Thrive.', 84, 1240);

    const link = document.createElement('a');
    link.download = `pulse-wrapped-${period}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  if (!open) return null;

  const totalSlides = 4;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PULSE Wrapped Story"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div className="relative flex w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#38383F] bg-gradient-to-br from-[#101012] via-[#19191D] to-[#2B1406] p-6 text-[#F7F7F8] shadow-2xl">
        {/* Progress bars */}
        <div className="mb-4 grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              onClick={() => setSlide(i)}
              className={`h-1.5 rounded-full transition-colors ${
                i <= slide ? 'bg-[#FF7417]' : 'bg-white/20'
              }`}
            />
          ))}
        </div>

        {/* Top bar: Period switcher + close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex rounded-xl bg-white/10 p-1">
            {(['weekly', 'monthly', 'yearly'] as const).map((p) => {
              const info = availability[p];
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setPeriod(p);
                    setSlide(0);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold capitalize transition-colors ${
                    period === p ? 'bg-[#FF7417] text-[#101012]' : 'text-white/75 hover:text-white'
                  }`}
                >
                  {p}
                  {info.unlocked && (
                    <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PULSE Wrapped"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Window status pill */}
        <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-white/70">
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="h-3.5 w-3.5 text-[#FF7417]" />
            {activeAvail.statusLabel}
          </span>
          {isDemo && !activeAvail.unlocked && (
            <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-[#FF7417]">
              DEMO PREVIEW
            </span>
          )}
        </div>

        {/* Locked state outside 4-day window (in Personal mode) */}
        {isLocked ? (
          <div className="my-10 flex min-h-[260px] flex-col items-center justify-center space-y-4 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[#FF7417]">
              <Lock className="h-7 w-7" />
            </span>
            <h2 className="text-2xl font-black tracking-tight">
              {periodLabel} Wrap is Locked
            </h2>
            <p className="max-w-xs text-sm text-white/75">
              PULSE Wrapped unlocks at the end of each period (<strong>Sunday</strong> for Weekly,{' '}
              <strong>last day of the month</strong> for Monthly, and <strong>Dec 31</strong> for
              Yearly) and stays open for <strong>4 days</strong>.
            </p>
            <p className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-[#FF7417]">
              {activeAvail.statusLabel}
            </p>
          </div>
        ) : (
          <>
            {/* Story Slide Content */}
            <div key={`${period}-${slide}`} className="pulse-fade-up my-6 min-h-[260px] space-y-4">
          {slide === 0 && (
            <>
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#FF7417]">
                <Sparkles className="h-3.5 w-3.5" />
                PULSE Wrapped · {periodLabel}
              </p>
              <h2 className="text-6xl font-black tracking-tight tabular-nums">
                <AnimatedNumber value={stats.totalMinutes} />
                <span className="ml-2 text-2xl font-bold text-[#FF7417]">min</span>
              </h2>
              <p className="text-base text-white/80">
                You showed up across <strong>{stats.uniqueDays} active days</strong> and{' '}
                <strong>{stats.count} sessions</strong>
                {stats.totalDistanceM > 0
                  ? `, covering ${formatDistance(stats.totalDistanceM, units)}`
                  : ''}
                .
              </p>
            </>
          )}

          {slide === 1 && (
            <>
              <p className="text-xs font-bold uppercase tracking-widest text-[#FF7417]">
                Your Signature Move
              </p>
              <h2 className="text-4xl font-black tracking-tight">
                {stats.topType ? stats.topType.label : 'Ready to start'}
              </h2>
              {stats.topType ? (
                <p className="text-base text-white/80">
                  Your #1 activity in {periodLabel.toLowerCase()} with{' '}
                  <strong>{formatMinutesDisplay(stats.topType.minutes)} min</strong> across{' '}
                  <strong>{stats.topType.count} sessions</strong>.
                </p>
              ) : (
                <p className="text-base text-white/75">
                  Log activities to reveal your top movement pattern.
                </p>
              )}
              <div className="space-y-2 pt-2">
                {stats.sortedTypes.map((t) => {
                  const pct =
                    stats.totalMinutes > 0
                      ? Math.round((t.minutes / stats.totalMinutes) * 100)
                      : 0;
                  return (
                    <div key={t.typeId} className="space-y-1 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>{t.label}</span>
                        <span className="tabular-nums">{formatMinutesDisplay(t.minutes)}m</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#FF7417]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {slide === 2 && (
            <>
              <p className="text-xs font-bold uppercase tracking-widest text-[#FF7417]">
                Energy &amp; Rhythm
              </p>
              <h2 className="text-5xl font-black tracking-tight tabular-nums">
                {stats.avgEnergy !== null ? `${stats.avgEnergy.toFixed(1)} / 5` : '—'}
              </h2>
              <p className="text-base text-white/80">
                Average post-session energy rating.
                {stats.peakWeekday && (
                  <>
                    {' '}
                    <strong>{stats.peakWeekday}s</strong> are your most active day (
                    {formatMinutesDisplay(stats.peakWeekdayMin)} min).
                  </>
                )}
              </p>
            </>
          )}

          {slide === 3 && (
            <>
              <p className="text-xs font-bold uppercase tracking-widest text-[#FF7417]">
                Share Your Recap
              </p>
              <h2 className="text-3xl font-black tracking-tight">
                Download your {periodLabel} card
              </h2>
              <p className="text-sm text-white/75">
                Exports a clean `1080×1350` PNG summary card ready for Instagram or your study
                journal — with zero personal location data included.
              </p>
              <button
                type="button"
                onClick={downloadInstagramCard}
                className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#FF7417] px-5 font-bold text-[#101012] hover:opacity-95"
              >
                <Download className="h-4 w-4" />
                Download Summary Card (PNG)
              </button>
            </>
          )}
        </div>

            {/* Navigation footer */}
            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <button
                type="button"
                disabled={slide === 0}
                onClick={() => setSlide((s) => Math.max(0, s - 1))}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-white/10 px-3 text-xs font-semibold disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <span className="text-xs font-semibold text-white/60 tabular-nums">
                {slide + 1} / {totalSlides}
              </span>
              <button
                type="button"
                disabled={slide === totalSlides - 1}
                onClick={() => setSlide((s) => Math.min(totalSlides - 1, s + 1))}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-[#FF7417] px-3 text-xs font-bold text-[#101012] disabled:opacity-35"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
