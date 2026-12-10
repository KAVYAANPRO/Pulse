import { useId, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  MapPin,
  Shield,
  Volume2,
} from 'lucide-react';
import { PrivacyPolicyModal } from '../../components/PrivacyPolicyModal';
import { PulseLogo } from '../../components/PulseLogo';
import { speakCue } from '../../recording/voiceCoach';

export interface AuthUser {
  email: string;
  phone?: string;
  name?: string;
  age?: number;
}

interface LoginViewProps {
  onBackToLanding: () => void;
  onContinueLocal: () => void;
  onAuthSuccess: (
    user: AuthUser,
    permissions: { gpsLabEnabled: boolean; studyBreakEnabled: boolean },
  ) => void;
}

export function LoginView({
  onBackToLanding,
  onContinueLocal,
  onAuthSuccess,
}: LoginViewProps) {
  const [step, setStep] = useState<'form' | 'permissions'>('form');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [ageText, setAgeText] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(true);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Permissions step state
  const [pendingUser, setPendingUser] = useState<AuthUser | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'granted' | 'denied' | 'unavailable'>('idle');
  const [voiceTested, setVoiceTested] = useState(false);
  const [studyBreak, setStudyBreak] = useState(false);

  const nameId = useId();
  const ageId = useId();
  const emailId = useId();
  const phoneId = useId();
  const passwordId = useId();
  const apiUrl = import.meta.env.VITE_API_URL as string | undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Enter a valid email address.');
      return;
    }
    if (phone.trim() && phone.trim().replace(/\D/g, '').length < 7) {
      setErrorMessage('Enter a valid phone number or leave it blank.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }
    if (!acceptedPrivacy) {
      setErrorMessage('Please review and accept the Privacy Policy to create or sign into an account.');
      return;
    }

    let parsedAge: number | undefined;
    if (ageText.trim()) {
      const n = Number(ageText.trim());
      if (!Number.isInteger(n) || n < 5 || n > 120) {
        setErrorMessage('Enter a valid age between 5 and 120, or leave blank.');
        return;
      }
      parsedAge = n;
    }

    const userObj: AuthUser = {
      email: email.trim(),
      phone: phone.trim() || undefined,
      name: name.trim() || undefined,
      age: parsedAge,
    };

    if (!apiUrl) {
      setPendingUser(userObj);
      setStep('permissions');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'signin' ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(`${apiUrl.replace(/\/$/, '')}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userObj.email,
          phone: userObj.phone,
          name: userObj.name,
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; token?: string };
      if (!res.ok) {
        setErrorMessage(data.message ?? 'Authentication failed.');
        return;
      }
      if (data.token) {
        localStorage.setItem('pulse_auth_token', data.token);
      }
      setPendingUser(userObj);
      setStep('permissions');
    } catch {
      // Graceful fallback to local account session if local MongoDB server isn't running yet
      setPendingUser(userObj);
      setStep('permissions');
    } finally {
      setSubmitting(false);
    }
  };

  const requestGpsPermission = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => setGpsStatus('granted'),
      () => setGpsStatus('denied'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  if (step === 'permissions' && pendingUser) {
    return (
      <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] px-4 py-8 text-[var(--text-primary)]">
        <div className="mx-auto w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-lg sm:p-8">
          <div className="flex items-center gap-2.5">
            <PulseLogo className="h-10 w-10" />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">Permissions &amp; Audio</h1>
              <p className="text-xs text-[var(--text-muted)]">
                Signed in as {pendingUser.name ?? pendingUser.email}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm text-[var(--text-muted)]">
            Choose which browser capabilities to enable for live workouts and voice coaching:
          </p>

          <div className="mt-5 space-y-3">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-5 w-5 text-[var(--accent-neon)]" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold">Live Foreground GPS</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Needed for real-time auto-pause &amp; route tracking
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={requestGpsPermission}
                  className="min-h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
                >
                  {gpsStatus === 'granted' ? 'Allowed' : 'Allow GPS'}
                </button>
              </div>
              {gpsStatus !== 'idle' && (
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  Status: <strong className="capitalize">{gpsStatus}</strong>
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Volume2 className="h-5 w-5 text-[var(--accent-neon)]" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold">Speaker Voice Cues</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Speaks 1 km splits &amp; auto-pause alerts
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    speakCue('PULSE voice coaching is active.', true);
                    setVoiceTested(true);
                  }}
                  className="min-h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold hover:bg-[var(--bg-elevated)]"
                >
                  {voiceTested ? 'Tested' : 'Test speaker'}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-[var(--status-success)]" aria-hidden="true" />
                <div>
                  <span className="block text-sm font-bold">Study-Break Reminders</span>
                  <span className="block text-xs text-[var(--text-muted)]">
                    Gentle in-app stretch banner while open
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={studyBreak}
                onChange={(e) => setStudyBreak(e.target.checked)}
                className="h-5 w-5"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() =>
              onAuthSuccess(pendingUser, {
                gpsLabEnabled: gpsStatus === 'granted',
                studyBreakEnabled: studyBreak,
              })
            }
            className="mt-6 min-h-11 w-full rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2.5 text-sm font-bold text-[var(--btn-primary-text)]"
          >
            Enter PULSE &amp; Unlock AI Coach
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] px-4 py-6 text-[var(--text-primary)]">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to overview
        </button>

        <div className="mt-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-lg sm:p-8">
          <div className="flex items-center gap-2.5">
            <PulseLogo className="h-10 w-10" />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">
                {mode === 'signin' ? 'Sign in to PULSE' : 'Create PULSE account'}
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Unlocks personalized AI Coach &amp; optional MongoDB sync
              </p>
            </div>
          </div>

          <div className="mt-5 flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMessage(null);
              }}
              aria-pressed={mode === 'signin'}
              className={`min-h-10 flex-1 rounded-lg text-xs font-bold ${
                mode === 'signin'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMessage(null);
              }}
              aria-pressed={mode === 'signup'}
              className={`min-h-10 flex-1 rounded-lg text-xs font-bold ${
                mode === 'signup'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--status-error)]"
              >
                {errorMessage}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={nameId} className="mb-1 block text-xs font-semibold">
                  Name (for AI personalization)
                </label>
                <input
                  id={nameId}
                  type="text"
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-11 w-full px-3 py-2 text-sm"
                  placeholder="Alex"
                />
              </div>
              <div>
                <label htmlFor={ageId} className="mb-1 block text-xs font-semibold">
                  Age (optional)
                </label>
                <input
                  id={ageId}
                  type="text"
                  inputMode="numeric"
                  value={ageText}
                  onChange={(e) => setAgeText(e.target.value)}
                  className="min-h-11 w-full px-3 py-2 text-sm tabular-nums"
                  placeholder="21 or 72"
                />
              </div>
            </div>

            <div>
              <label htmlFor={emailId} className="mb-1 block text-xs font-semibold">
                Email <span aria-hidden="true">*</span>
              </label>
              <input
                id={emailId}
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-11 w-full px-3 py-2 text-sm"
                placeholder="student@example.edu"
              />
            </div>

            <div>
              <label htmlFor={phoneId} className="mb-1 block text-xs font-semibold">
                Phone number (optional)
              </label>
              <input
                id={phoneId}
                name="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="min-h-11 w-full px-3 py-2 text-sm tabular-nums"
                placeholder="+91 98765 43210"
              />
            </div>

            <div>
              <label htmlFor={passwordId} className="mb-1 block text-xs font-semibold">
                Password <span aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <input
                  id={passwordId}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-11 w-full py-2 pl-3 pr-12 text-sm"
                  placeholder="At least 8 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 inline-flex min-h-9 min-w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[var(--text-muted)]">
              <input
                type="checkbox"
                checked={acceptedPrivacy}
                onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                I agree to the{' '}
                <button
                  type="button"
                  onClick={() => setPrivacyOpen(true)}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--btn-primary-bg)] underline"
                >
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  PULSE Privacy Policy
                </button>
                .
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 w-full rounded-xl bg-[var(--btn-primary-bg)] px-4 py-2.5 text-sm font-bold text-[var(--btn-primary-text)] hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? 'Connecting...' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <Database className="h-4 w-4 text-[var(--accent-neon)]" aria-hidden="true" />
              <span>
                Sync status: {apiUrl ? 'MongoDB API configured' : 'Local-first account'}
              </span>
            </div>
            <button
              type="button"
              onClick={onContinueLocal}
              className="mt-3 min-h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-elevated)]"
            >
              Continue without login (Local-First Journal)
            </button>
          </div>
        </div>
      </div>

      <PrivacyPolicyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}
