import { useId, useState } from 'react';
import { ModalDialog } from './ModalDialog';

interface WelcomeProfileModalProps {
  open: boolean;
  initialName?: string;
  initialAge?: number;
  onSave: (profile: { displayName?: string; age?: number }) => void;
  onSkip: () => void;
}

export function WelcomeProfileModal({
  open,
  initialName = '',
  initialAge,
  onSave,
  onSkip,
}: WelcomeProfileModalProps) {
  const [name, setName] = useState(initialName);
  const [ageText, setAgeText] = useState(initialAge ? String(initialAge) : '');
  const [error, setError] = useState<string | null>(null);

  const nameId = useId();
  const ageId = useId();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedAge = ageText.trim();
    let parsedAge: number | undefined;

    if (trimmedAge !== '') {
      const n = Number(trimmedAge);
      if (!Number.isInteger(n) || n < 5 || n > 120) {
        setError('Enter a valid age between 5 and 120, or leave blank.');
        return;
      }
      parsedAge = n;
    }

    setError(null);
    onSave({
      displayName: trimmedName || undefined,
      age: parsedAge,
    });
  };

  return (
    <ModalDialog open={open} onClose={onSkip} title="Personalize your journal (optional)">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-[var(--text-muted)]">
          Optionally add your name and age to see general WHO/CDC weekly walking &amp; activity
          references. Stored only on this device — skip anytime.
        </p>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-bg)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]"
          >
            {error}
          </p>
        )}

        <div>
          <label htmlFor={nameId} className="mb-1 block text-sm font-semibold">
            First name or nickname (optional)
          </label>
          <input
            id={nameId}
            type="text"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Alex"
            className="min-h-11 w-full px-3 py-2"
          />
        </div>

        <div>
          <label htmlFor={ageId} className="mb-1 block text-sm font-semibold">
            Age (optional, for weekly guideline reference)
          </label>
          <input
            id={ageId}
            type="text"
            inputMode="numeric"
            value={ageText}
            onChange={(e) => setAgeText(e.target.value)}
            placeholder="e.g. 21 or 72"
            className="min-h-11 w-full px-3 py-2 tabular-nums"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onSkip}
            className="min-h-11 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
          >
            Skip for now
          </button>
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2 text-sm font-semibold text-[var(--btn-primary-text)]"
          >
            Continue
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
