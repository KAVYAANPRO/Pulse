export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech synthesis errors
  }
}

export function speakCue(text: string, enabled = true, onDone?: () => void): void {
  if (!enabled || !isSpeechSupported()) {
    onDone?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.lang = 'en-US';
    if (onDone) {
      let called = false;
      const finish = () => {
        if (called) return;
        called = true;
        onDone();
      };
      utterance.onend = finish;
      utterance.onerror = finish;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    onDone?.();
  }
}

export function formatKmMilestoneCue(
  kmCompleted: number,
  activeSeconds: number,
  avgPaceMinPerKm: number | null,
): string {
  const mins = Math.floor(activeSeconds / 60);
  const secs = activeSeconds % 60;
  const timePart =
    mins > 0
      ? `${mins} ${mins === 1 ? 'minute' : 'minutes'} and ${secs} seconds`
      : `${secs} seconds`;

  if (avgPaceMinPerKm !== null && Number.isFinite(avgPaceMinPerKm) && avgPaceMinPerKm > 0) {
    const pMin = Math.floor(avgPaceMinPerKm);
    const pSec = Math.round((avgPaceMinPerKm - pMin) * 60);
    return `${kmCompleted} ${kmCompleted === 1 ? 'kilometer' : 'kilometers'} completed. Time: ${timePart}. Average pace: ${pMin} minutes ${pSec} seconds per kilometer.`;
  }

  return `${kmCompleted} ${kmCompleted === 1 ? 'kilometer' : 'kilometers'} completed. Time: ${timePart}.`;
}
