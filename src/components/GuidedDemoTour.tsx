import { useEffect, useRef, useState } from 'react';
import { MousePointer2, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { speakCue, stopSpeech } from '../recording/voiceCoach';

export interface TourStep {
  title: string;
  caption: string;
  voiceText: string;
  targetSelector: string;
  prepare?: () => void;
  onClickAction?: () => void;
  durationMs: number;
}

interface GuidedDemoTourProps {
  active: boolean;
  steps: TourStep[];
  onClose: () => void;
}

export function GuidedDemoTour({ active, steps, onClose }: GuidedDemoTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [cursorPos, setCursorPos] = useState({ x: 240, y: 180 });
  const [clicking, setClicking] = useState(false);

  // Keep latest callbacks in refs so re-renders in App NEVER re-trigger the current step!
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const voiceOnRef = useRef(voiceOn);
  voiceOnRef.current = voiceOn;

  useEffect(() => {
    if (!active) {
      stopSpeech();
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeech();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopSpeech();
    };
  }, [active]);

  useEffect(() => {
    if (!active) {
      setStepIdx(0);
      setPaused(false);
      return;
    }

    const current = stepsRef.current[stepIdx];
    if (!current) {
      stopSpeech();
      onCloseRef.current();
      return;
    }

    let minHoldDone = false;
    let speechDone = !voiceOnRef.current;
    let advanced = false;

    const tryAdvance = () => {
      if (advanced || paused || !minHoldDone || !speechDone) return;
      advanced = true;
      if (stepIdx + 1 >= stepsRef.current.length) {
        stopSpeech();
        onCloseRef.current();
      } else {
        setStepIdx((i) => i + 1);
      }
    };

    current.prepare?.();
    if (voiceOnRef.current) {
      speakCue(current.voiceText, true, () => {
        speechDone = true;
        // Brief natural 450ms pause after finishing the sentence
        window.setTimeout(tryAdvance, 450);
      });
    }

    const moveTimer = window.setTimeout(() => {
      const el = document.querySelector(current.targetSelector);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const rect = el.getBoundingClientRect();
        setCursorPos({
          x: Math.max(24, Math.min(window.innerWidth - 40, rect.left + rect.width * 0.5)),
          y: Math.max(24, Math.min(window.innerHeight - 40, rect.top + rect.height * 0.5)),
        });
      }
    }, 120);

    const clickTimer = window.setTimeout(() => {
      setClicking(true);
      current.onClickAction?.();
      window.setTimeout(() => setClicking(false), 260);
    }, 850);

    if (paused) {
      return () => {
        window.clearTimeout(moveTimer);
        window.clearTimeout(clickTimer);
      };
    }

    // Minimum visual hold time (2.6s when voice is on, or full durationMs when muted)
    const minTimer = window.setTimeout(() => {
      minHoldDone = true;
      tryAdvance();
    }, voiceOnRef.current ? Math.min(current.durationMs, 2600) : current.durationMs);

    // Safety ceiling (14s) in case browser blocks speechSynthesis events
    const safetyTimer = window.setTimeout(() => {
      speechDone = true;
      minHoldDone = true;
      tryAdvance();
    }, 14_000);

    return () => {
      advanced = true;
      window.clearTimeout(moveTimer);
      window.clearTimeout(clickTimer);
      window.clearTimeout(minTimer);
      window.clearTimeout(safetyTimer);
    };
  }, [active, stepIdx, paused]);

  if (!active || !steps[stepIdx]) return null;

  const current = steps[stepIdx]!;

  return (
    <div className="pointer-events-none fixed inset-0 z-[90]">
      {/* Autonomous Animated Cursor */}
      <div
        style={{
          transform: `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0) scale(${clicking ? 0.82 : 1})`,
          transition: 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="fixed left-0 top-0 z-[95]"
      >
        <div className="relative">
          {clicking && (
            <span className="absolute -left-3 -top-3 h-10 w-10 animate-ping rounded-full bg-[#FF6500]/60" />
          )}
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#18181B] text-[#FF7417] shadow-xl ring-2 ring-[#FF7417]">
            <MousePointer2 className="h-4 w-4 fill-current" />
          </div>
        </div>
      </div>

      {/* Keynote Caption Pill */}
      <div className="pointer-events-auto fixed bottom-6 left-1/2 z-[100] flex w-[min(94vw,36rem)] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-[#38383F] bg-[#18181B]/95 px-4 py-3 text-[#F7F7F8] shadow-2xl backdrop-blur">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF7417]">
            PULSE Keynote Demo · Step {stepIdx + 1}/{steps.length}
          </p>
          <p className="truncate text-sm font-bold">{current.title}</p>
          <p className="truncate text-xs text-[#B4B4BD]">{current.caption}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (voiceOn) stopSpeech();
              setVoiceOn((v) => !v);
            }}
            aria-label={voiceOn ? 'Mute tour voice' : 'Enable tour voice'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
          >
            {voiceOn ? <Volume2 className="h-4 w-4 text-[#FF7417]" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!paused) stopSpeech();
              setPaused((p) => !p);
            }}
            aria-label={paused ? 'Resume guided demo' : 'Pause guided demo'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            aria-label="Exit guided demo"
            className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#FF7417] px-3 text-xs font-bold text-[#101012]"
          >
            <X className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
      </div>
    </div>
  );
}
