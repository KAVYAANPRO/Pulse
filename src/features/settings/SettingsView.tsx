import { useRef, useState } from 'react';
import { Download, LogOut, RefreshCw, Shield, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { ModalDialog } from '../../components/ModalDialog';
import { PrivacyPolicyModal } from '../../components/PrivacyPolicyModal';
import { getAgeGuidance } from '../../domain/guidance';
import type { Settings, ThemePreference, UnitSystem } from '../../domain/types';

interface SettingsViewProps {
  settings: Settings;
  isSignedIn: boolean;
  onSignOut: () => void;
  onUpdateSettings: (patch: Partial<Settings>) => void;
  onResetDemo: () => Promise<void>;
  onDeleteAll: () => Promise<void>;
  onExportJson: () => Promise<string>;
  onImportJson: (raw: string) => Promise<{ count: number }>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

export function SettingsView({
  settings,
  isSignedIn,
  onSignOut,
  onUpdateSettings,
  onResetDemo,
  onDeleteAll,
  onExportJson,
  onImportJson,
  onNotify,
}: SettingsViewProps) {
  const [nameText, setNameText] = useState(settings.displayName ?? '');
  const [ageText, setAgeText] = useState(settings.age !== undefined ? String(settings.age) : '');
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedAge = ageText.trim();
    let parsedAge: number | undefined;
    if (trimmedAge !== '') {
      const n = Number(trimmedAge);
      if (!Number.isInteger(n) || n < 5 || n > 120) {
        setProfileErr('Enter a valid age between 5 and 120, or leave blank.');
        return;
      }
      parsedAge = n;
    }
    setProfileErr(null);
    onUpdateSettings({
      displayName: nameText.trim() || undefined,
      age: parsedAge,
      profilePrompted: true,
    });
    onNotify('success', 'Profile preferences updated locally.');
  };

  const handleExport = async () => {
    try {
      const json = await onExportJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pulse-backup-${settings.demo ? 'demo' : 'personal'}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('success', 'Backup exported (routes excluded for privacy).');
    } catch {
      onNotify('error', 'Failed to export backup.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await onImportJson(text);
      onNotify('success', `Imported ${res.count} activities.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Invalid backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Settings & Privacy</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Manage your optional profile reference, workspace, theme, and local storage. Weekly
          active-minute goals can be edited in the Exercise tab.
        </p>
      </div>

      {/* Optional Name & Age Reference */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-base font-bold">Optional profile &amp; age reference</h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Used locally for greeting and WHO/CDC weekly movement reference advisories. Never
          exported or shared.
        </p>
        <form onSubmit={handleProfileSave} className="mt-3 grid gap-3 sm:grid-cols-3 sm:items-end">
          <div>
            <label htmlFor="settings-name" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Name (optional)
            </label>
            <input
              id="settings-name"
              type="text"
              maxLength={40}
              value={nameText}
              onChange={(e) => setNameText(e.target.value)}
              placeholder="e.g. Alex"
              className="min-h-11 w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="settings-age" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Age (optional)
            </label>
            <input
              id="settings-age"
              type="text"
              inputMode="numeric"
              value={ageText}
              onChange={(e) => setAgeText(e.target.value)}
              placeholder="e.g. 21 or 72"
              className="min-h-11 w-full px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2 text-sm font-semibold text-[var(--btn-primary-text)]"
          >
            Save profile
          </button>
        </form>
        {profileErr && (
          <p role="alert" className="mt-2 text-xs font-medium text-[var(--status-error)]">
            {profileErr}
          </p>
        )}
        {(() => {
          const g = getAgeGuidance(ageText.trim() ? Number(ageText) : undefined);
          return g ? (
            <p className="mt-2 text-xs text-[var(--text-muted)]">{g.summary}</p>
          ) : null;
        })()}
      </section>

      {/* Appearance & Units */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-base font-bold">Appearance & Units</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-theme" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Theme
            </label>
            <select
              id="settings-theme"
              value={settings.theme}
              onChange={(e) => onUpdateSettings({ theme: e.target.value as ThemePreference })}
              className="min-h-11 w-full px-3 py-2 text-sm"
            >
              <option value="system">System default</option>
              <option value="light">Light (Warm White & Graphite)</option>
              <option value="dark">Dark (Charcoal & Orange)</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-units" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Distance & speed units
            </label>
            <select
              id="settings-units"
              value={settings.units}
              onChange={(e) => onUpdateSettings({ units: e.target.value as UnitSystem })}
              className="min-h-11 w-full px-3 py-2 text-sm"
            >
              <option value="metric">Metric (km, km/h, min/km)</option>
              <option value="imperial">Imperial (mi, mph, min/mi)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Workspace Mode & Demo */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-base font-bold">Workspace mode</h2>
        <p className="text-xs text-[var(--text-muted)]">
          The fictional demo workspace uses an isolated IndexedDB namespace and never merges with
          your personal workspace.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onUpdateSettings({ demo: true })}
            aria-pressed={settings.demo}
            className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold ${
              settings.demo
                ? 'border-[var(--btn-primary-bg)] bg-[var(--bg-elevated)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
            }`}
          >
            Fictional Demo Workspace
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ demo: false })}
            aria-pressed={!settings.demo}
            className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-semibold ${
              !settings.demo
                ? 'border-[var(--btn-primary-bg)] bg-[var(--bg-elevated)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
            }`}
          >
            Clean Personal Workspace
          </button>

          {settings.demo && (
            <button
              type="button"
              onClick={async () => {
                await onResetDemo();
                onNotify('success', 'Fictional demo workspace reset.');
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reset demo data
            </button>
          )}
        </div>
      </section>

      {/* Student Schedule Mode & P2 GPS Lab */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-base font-bold">Optional modes</h2>

        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={settings.studyBreakEnabled}
            onChange={(e) => onUpdateSettings({ studyBreakEnabled: e.target.checked })}
            className="mt-1 h-5 w-5"
          />
          <div>
            <span className="block text-sm font-semibold">Student study-break reminder</span>
            <span className="block text-xs text-[var(--text-muted)]">
              Shows a gentle, dismissible in-app break banner while PULSE is open. No push
              notifications.
            </span>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 border-t border-[var(--border-subtle)] pt-4">
          <input
            type="checkbox"
            checked={settings.gpsLabEnabled}
            onChange={(e) => onUpdateSettings({ gpsLabEnabled: e.target.checked })}
            className="mt-1 h-5 w-5"
          />
          <div>
            <span className="block text-sm font-semibold">
              Enable foreground GPS Lab (experimental, non-submission)
            </span>
            <span className="block text-xs text-[var(--text-muted)]">
              Disabled by default and inactive in Demo mode. Requests location only when you
              explicitly start a GPS Lab session; never tracks in the background.
            </span>
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-3 border-t border-[var(--border-subtle)] pt-4">
          <input
            type="checkbox"
            checked={settings.mapTilesOptIn}
            onChange={(e) => onUpdateSettings({ mapTilesOptIn: e.target.checked })}
            className="mt-1 h-5 w-5"
          />
          <div>
            <span className="block text-sm font-semibold">
              Opt-in external map tiles (requires VITE_MAPS_API_KEY)
            </span>
            <span className="block text-xs text-[var(--text-muted)]">
              When enabled outside Demo mode, route previews fetch map tiles from your configured
              provider (`VITE_MAPS_TILE_URL`). Tile requests expose viewport coordinates to that
              provider; falls back to the local SVG schematic when offline or without a key.
            </span>
          </div>
        </label>
      </section>

      {/* Backup & Delete */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[var(--status-success)]" aria-hidden="true" />
          <h2 className="text-base font-bold">Local-first data & backups</h2>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          All data stays in your browser&apos;s IndexedDB. Clearing browser site data will remove it;
          export a JSON backup anytime. Route coordinates are excluded from JSON exports.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
          >
            <Shield className="h-4 w-4" aria-hidden="true" />
            Privacy policy
          </button>

          {isSignedIn && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          )}

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--status-error)] px-4 py-2 text-sm font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-bg)]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete all workspace data
          </button>
        </div>
      </section>

      <ModalDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete all workspace data?"
      >
        <p className="text-sm text-[var(--text-muted)]">
          This permanently removes all activities, routes, drafts, and goal settings in your{' '}
          <strong>{settings.demo ? 'Demo' : 'Personal'}</strong> workspace. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            autoFocus
            onClick={() => setConfirmDeleteOpen(false)}
            className="min-h-11 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={async () => {
              await onDeleteAll();
              setConfirmDeleteOpen(false);
              onNotify('success', 'All workspace data deleted.');
            }}
            className="min-h-11 rounded-xl bg-[var(--status-error)] px-4 py-2 text-sm font-semibold text-white"
          >
            Delete all
          </button>
        </div>
      </ModalDialog>
      <PrivacyPolicyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}
