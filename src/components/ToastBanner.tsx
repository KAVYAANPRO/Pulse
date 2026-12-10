import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error';
  text: string;
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  const isError = toast.kind === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`fixed bottom-20 right-4 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 shadow-lg lg:bottom-6 ${
        isError
          ? 'border-[var(--status-error)] bg-[var(--status-error-bg)] text-[var(--status-error)]'
          : 'border-[var(--status-success)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
      }`}
    >
      {isError ? (
        <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
      )}
      <span className="text-sm font-medium">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg hover:opacity-80"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
