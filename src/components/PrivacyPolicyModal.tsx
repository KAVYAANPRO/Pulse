import { ModalDialog } from './ModalDialog';

interface PrivacyPolicyModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyPolicyModal({ open, onClose }: PrivacyPolicyModalProps) {
  return (
    <ModalDialog open={open} onClose={onClose} title="PULSE Privacy Policy & Permissions">
      <div className="space-y-3 text-sm text-[var(--text-muted)]">
        <p>
          <strong className="text-[var(--text-primary)]">1. Local-First Data Ownership:</strong>{' '}
          Your activities, goals, routes, and profile preferences are stored locally in your
          browser&apos;s IndexedDB and localStorage. PULSE does not sell data or run third-party
          analytics trackers.
        </p>
        <p>
          <strong className="text-[var(--text-primary)]">2. Account &amp; Optional MongoDB Sync:</strong>{' '}
          Core journaling works without an account. Signing in with email/phone unlocks the
          personalized AI Coach locally and, if you configure <code>VITE_API_URL</code>, syncs
          with your own MongoDB server.
        </p>
        <p>
          <strong className="text-[var(--text-primary)]">3. Location (GPS) Permission:</strong>{' '}
          Location is never requested on dashboard load. When you start a Live GPS workout,
          browser geolocation runs only in the foreground while the tab is visible. If you enable
          MapTiler tiles, map viewport tile requests are sent to MapTiler.
        </p>
        <p>
          <strong className="text-[var(--text-primary)]">4. Voice &amp; Audio Cues:</strong>{' '}
          Spoken auto-pause and 1 km milestone cues use your browser&apos;s built-in Speech
          Synthesis locally — no audio is recorded or uploaded.
        </p>
        <p>
          <strong className="text-[var(--text-primary)]">5. Non-Medical Disclaimer:</strong>{' '}
          Age-group walking references (WHO/CDC) and AI Coach responses are for general
          informational reflection only and are not medical advice.
        </p>
      </div>
      <div className="mt-5 flex justify-end">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="min-h-11 rounded-xl bg-[var(--btn-primary-bg)] px-5 py-2 text-sm font-semibold text-[var(--btn-primary-text)]"
        >
          Close
        </button>
      </div>
    </ModalDialog>
  );
}
