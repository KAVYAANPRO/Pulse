export interface WakeLockHandle {
  release(): Promise<void>;
}

/**
 * Feature-detected Screen Wake Lock helper.
 * Never promises background operation; releases cleanly on pause, finish, or hidden tab.
 */
export async function acquireWakeLock(): Promise<WakeLockHandle | null> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
    return null;
  }
  try {
    const sentinel = await navigator.wakeLock.request('screen');
    return {
      release: async () => {
        try {
          if (!sentinel.released) {
            await sentinel.release();
          }
        } catch {
          // Ignore release errors
        }
      },
    };
  } catch {
    return null;
  }
}
