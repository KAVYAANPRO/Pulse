import { useEffect, useId, useState } from 'react';
import { ACTIVITY_CATALOG, ENERGY_LABELS, getActivityType } from '../domain/catalog';
import { getTodayLocalDate } from '../domain/dates';
import type { Activity, EnergyRating } from '../domain/types';
import {
  MAX_NOTE_LENGTH,
  hasValidationErrors,
  validateActivityInput,
  type ValidationErrors,
} from '../domain/validation';
import { ModalDialog } from './ModalDialog';

interface ActivityFormModalProps {
  open: boolean;
  onClose: () => void;
  initialActivity?: Activity | null;
  defaultTypeId?: string;
  isDemo: boolean;
  onSave: (activity: Activity) => Promise<void>;
}

export function ActivityFormModal({
  open,
  onClose,
  initialActivity,
  defaultTypeId = 'walking',
  isDemo,
  onSave,
}: ActivityFormModalProps) {
  const isEditing = Boolean(initialActivity);
  const todayStr = getTodayLocalDate();

  const [date, setDate] = useState(todayStr);
  const [typeId, setTypeId] = useState(defaultTypeId);
  const [minutesText, setMinutesText] = useState('30');
  const [energy, setEnergy] = useState<number>(4);
  const [note, setNote] = useState('');
  const [distanceKmText, setDistanceKmText] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const dateId = useId();
  const typeIdField = useId();
  const minutesId = useId();
  const noteId = useId();
  const distanceId = useId();
  const stepsId = useId();

  useEffect(() => {
    if (!open) return;
    if (initialActivity) {
      setDate(initialActivity.date);
      setTypeId(initialActivity.typeId);
      setMinutesText(String(Math.round((initialActivity.durationSeconds / 60) * 10) / 10));
      setEnergy(initialActivity.energy);
      setNote(initialActivity.note ?? '');
      setDistanceKmText(
        initialActivity.distanceM !== undefined
          ? String(Math.round((initialActivity.distanceM / 1000) * 100) / 100)
          : '',
      );
      setStepsText(initialActivity.steps !== undefined ? String(initialActivity.steps) : '');
    } else {
      setDate(getTodayLocalDate());
      setTypeId(defaultTypeId);
      setMinutesText('30');
      setEnergy(4);
      setNote('');
      setDistanceKmText('');
      setStepsText('');
    }
    setErrors({});
    setSubmitting(false);
  }, [open, initialActivity, defaultTypeId]);

  const selectedType = getActivityType(typeId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMinutes = Number(minutesText);
    const parsedDistanceM =
      distanceKmText.trim() !== '' ? Number(distanceKmText) * 1000 : undefined;
    const parsedSteps = stepsText.trim() !== '' ? Number(stepsText) : undefined;

    const validation = validateActivityInput(
      {
        date,
        typeId,
        minutes: parsedMinutes,
        energy,
        note: note.trim() || undefined,
        distanceM: parsedDistanceM,
        steps: parsedSteps,
      },
      getTodayLocalDate(),
    );

    if (hasValidationErrors(validation)) {
      setErrors(validation);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const now = Date.now();
      const durationSeconds = Math.round(parsedMinutes * 60);
      const record: Activity = {
        id: initialActivity?.id ?? crypto.randomUUID(),
        date,
        typeId,
        durationSeconds,
        energy: energy as EnergyRating,
        note: note.trim() ? note.trim() : undefined,
        source: initialActivity?.source ?? (isDemo ? 'demo' : 'manual'),
        createdAt: initialActivity?.createdAt ?? now,
        updatedAt: now,
        distanceM:
          selectedType.supportsManualDistance && parsedDistanceM !== undefined
            ? Math.round(parsedDistanceM)
            : initialActivity?.distanceM,
        steps:
          selectedType.supportsSteps && parsedSteps !== undefined
            ? parsedSteps
            : initialActivity?.steps,
        stepsSource:
          selectedType.supportsSteps && parsedSteps !== undefined
            ? initialActivity?.stepsSource ?? 'manual'
            : initialActivity?.stepsSource,
        routeId: initialActivity?.routeId,
        activeSeconds: initialActivity?.activeSeconds,
        elapsedSeconds: initialActivity?.elapsedSeconds,
      };
      await onSave(record);
      onClose();
    } catch (err) {
      setErrors({
        general: err instanceof Error ? err.message : 'Unable to save activity. Storage may be unavailable.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit activity' : 'Log activity'}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errors.general && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-error)]"
          >
            {errors.general}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={dateId} className="mb-1.5 block text-sm font-semibold">
              Date <span aria-hidden="true">*</span>
            </label>
            <input
              id={dateId}
              name="date"
              type="date"
              max={todayStr}
              required
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? `${dateId}-err` : undefined}
              className="min-h-11 w-full px-3 py-2"
            />
            {errors.date && (
              <p id={`${dateId}-err`} className="mt-1 text-xs font-medium text-[var(--status-error)]">
                {errors.date}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={typeIdField} className="mb-1.5 block text-sm font-semibold">
              Activity type <span aria-hidden="true">*</span>
            </label>
            <select
              id={typeIdField}
              name="typeId"
              value={typeId}
              onChange={(e) => {
                setTypeId(e.target.value);
                if (errors.typeId) setErrors((prev) => ({ ...prev, typeId: undefined }));
              }}
              aria-invalid={Boolean(errors.typeId)}
              aria-describedby={errors.typeId ? `${typeIdField}-err` : undefined}
              className="min-h-11 w-full px-3 py-2"
            >
              {ACTIVITY_CATALOG.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            {errors.typeId && (
              <p id={`${typeIdField}-err`} className="mt-1 text-xs font-medium text-[var(--status-error)]">
                {errors.typeId}
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor={minutesId} className="mb-1.5 block text-sm font-semibold">
            Duration (minutes) <span aria-hidden="true">*</span>
          </label>
          <input
            id={minutesId}
            name="minutes"
            type="text"
            inputMode="decimal"
            required
            value={minutesText}
            onChange={(e) => {
              setMinutesText(e.target.value);
              if (errors.minutes) setErrors((prev) => ({ ...prev, minutes: undefined }));
            }}
            aria-invalid={Boolean(errors.minutes)}
            aria-describedby={errors.minutes ? `${minutesId}-err` : undefined}
            className="min-h-11 w-full px-3 py-2 tabular-nums"
            placeholder="e.g. 30"
          />
          {errors.minutes && (
            <p id={`${minutesId}-err`} className="mt-1 text-xs font-medium text-[var(--status-error)]">
              {errors.minutes}
            </p>
          )}
        </div>

        <fieldset className="rounded-xl border border-[var(--border-subtle)] p-3">
          <legend className="px-1 text-sm font-semibold">
            Energy after activity (1–5) <span aria-hidden="true">*</span>
          </legend>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {([1, 2, 3, 4, 5] as const).map((level) => {
              const selected = energy === level;
              return (
                <label
                  key={level}
                  className={`flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2 text-center text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-[var(--btn-primary-bg)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="energy"
                    value={level}
                    checked={selected}
                    onChange={() => {
                      setEnergy(level);
                      if (errors.energy) setErrors((prev) => ({ ...prev, energy: undefined }));
                    }}
                    className="sr-only"
                  />
                  <span className="text-base font-bold tabular-nums">{level}</span>
                  <span className="mt-0.5 hidden sm:inline">{ENERGY_LABELS[level].split(' — ')[1]}</span>
                </label>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Selected: {ENERGY_LABELS[energy as EnergyRating] ?? 'None'}
          </p>
          {errors.energy && (
            <p className="mt-1 text-xs font-medium text-[var(--status-error)]">{errors.energy}</p>
          )}
        </fieldset>

        {(selectedType.supportsManualDistance || selectedType.supportsSteps) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {selectedType.supportsManualDistance && (
              <div>
                <label htmlFor={distanceId} className="mb-1.5 block text-sm font-semibold">
                  Distance (km, optional)
                </label>
                <input
                  id={distanceId}
                  name="distanceKm"
                  type="text"
                  inputMode="decimal"
                  value={distanceKmText}
                  onChange={(e) => setDistanceKmText(e.target.value)}
                  aria-invalid={Boolean(errors.distanceKm)}
                  className="min-h-11 w-full px-3 py-2 tabular-nums"
                  placeholder="Optional"
                />
                {errors.distanceKm && (
                  <p className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {errors.distanceKm}
                  </p>
                )}
              </div>
            )}

            {selectedType.supportsSteps && (
              <div>
                <label htmlFor={stepsId} className="mb-1.5 block text-sm font-semibold">
                  Steps (optional manual)
                </label>
                <input
                  id={stepsId}
                  name="steps"
                  type="text"
                  inputMode="numeric"
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  aria-invalid={Boolean(errors.steps)}
                  className="min-h-11 w-full px-3 py-2 tabular-nums"
                  placeholder="Optional"
                />
                {errors.steps && (
                  <p className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {errors.steps}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor={noteId} className="text-sm font-semibold">
              Note (optional)
            </label>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {note.length}/{MAX_NOTE_LENGTH}
            </span>
          </div>
          <textarea
            id={noteId}
            name="note"
            rows={2}
            maxLength={MAX_NOTE_LENGTH + 20}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              if (errors.note) setErrors((prev) => ({ ...prev, note: undefined }));
            }}
            aria-invalid={Boolean(errors.note)}
            aria-describedby={errors.note ? `${noteId}-err` : undefined}
            className="w-full px-3 py-2"
            placeholder="How did the session feel? (no personal data)"
          />
          {errors.note && (
            <p id={`${noteId}-err`} className="mt-1 text-xs font-medium text-[var(--status-error)]">
              {errors.note}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2 text-sm font-semibold text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEditing ? 'Save changes' : 'Save activity'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
