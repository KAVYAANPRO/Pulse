import { useId, useState, type ReactNode } from 'react';
import { ExternalLink, Lock, Send, Sparkles } from 'lucide-react';
import { askPulseCoach, generateCoachReply, type CoachMessage } from '../../domain/aiCoach';
import type { Activity, UnitSystem } from '../../domain/types';

function renderInlineFormatting(line: string): ReactNode[] {
  const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return part.replace(/\*/g, '');
  });
}

function FormattedCoachText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        const bulletMatch = /^(?:•|-|\*)\s+(.*)$/.exec(trimmed);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-neon)]" />
              <span>{renderInlineFormatting(bulletMatch[1] ?? '')}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

interface PulseCoachViewProps {
  isSignedIn: boolean;
  userName?: string;
  age?: number;
  goalMinutes: number;
  todayStr: string;
  units: UnitSystem;
  activities: Activity[];
  onOpenLogin: () => void;
}

const QUICK_PROMPTS = [
  'How much have I exercised this year?',
  'How much should I walk per day for my age?',
  'Which exercise should I perform for stamina?',
  'Which activity gives me the highest energy?',
];

export function PulseCoachView({
  isSignedIn,
  userName,
  age,
  goalMinutes,
  todayStr,
  units,
  activities,
  onOpenLogin,
}: PulseCoachViewProps) {
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const hasGeminiKey = Boolean((import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim());

  const [messages, setMessages] = useState<CoachMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: generateCoachReply('hello', {
        userName,
        age,
        goalMinutes,
        todayStr,
        units,
        activities,
      }),
      timestamp: Date.now(),
    },
  ]);

  const inputId = useId();

  if (!isSignedIn) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]">
          <Lock className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight">
          Sign in to unlock PULSE AI Coach
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          For your privacy, the personalized AI Coach (which reads your full-year exercise history,
          age-group guidelines, and Energy Lens) is available after signing in with your email and
          phone. All core journaling features (Home, Exercise, History, Insights) remain available
          without login.
        </p>
        <button
          type="button"
          onClick={onOpenLogin}
          className="mt-6 min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-6 py-2.5 text-sm font-bold text-[var(--btn-primary-text)]"
        >
          Sign in &amp; configure permissions
        </button>
      </div>
    );
  }

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;
    const userMsg: CoachMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    try {
      const result = await askPulseCoach(trimmed, {
        userName,
        age,
        goalMinutes,
        todayStr,
        units,
        activities,
      });
      const botMsg: CoachMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: result.text,
        timestamp: Date.now(),
        sources: result.sources,
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--accent-neon)]" aria-hidden="true" />
            <h1 className="text-2xl font-extrabold tracking-tight">PULSE AI Coach</h1>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
              {hasGeminiKey ? 'Gemini AI + Local Data' : 'Local AI Engine'}
            </span>
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Personalized to {userName ? `${userName}'s` : 'your'} {activities.length} logged
            sessions &amp; WHO/CDC guidelines. Not medical advice.
          </p>
        </div>
      </div>

      {/* Quick prompt chips */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void sendPrompt(q)}
            className="min-h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat thread */}
      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  m.role === 'user'
                    ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                }`}
              >
                {m.role === 'user' ? m.text : <FormattedCoachText text={m.text} />}
                {m.sources && m.sources.length > 0 && (
                  <div className="mt-3 border-t border-[var(--border-subtle)] pt-2">
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                      Sources
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {m.sources.map((src) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--btn-primary-bg)] hover:bg-[var(--bg-elevated)]"
                        >
                          <span className="max-w-[180px] truncate">{src.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex justify-start">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
                Thinking...
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="flex gap-2 border-t border-[var(--border-subtle)] pt-3"
        >
          <label htmlFor={inputId} className="visually-hidden">
            Ask PULSE AI Coach
          </label>
          <input
            id={inputId}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your yearly stats, age walking target, or any exercise..."
            className="min-h-11 flex-1 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={thinking}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--btn-primary-bg)] px-4 text-sm font-semibold text-[var(--btn-primary-text)] disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
