import type { RoutePoint } from '../domain/types';

export type GpsPermissionState = 'prompt' | 'granted' | 'denied' | 'unavailable';

export interface GpsWatchCallbacks {
  onPoint: (point: RoutePoint) => void;
  onStatus: (status: GpsPermissionState, message?: string) => void;
}

export interface GpsWatcher {
  stop(): void;
}

export function isGeolocationAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof navigator !== 'undefined' &&
    'geolocation' in navigator
  );
}

/**
 * Starts foreground geolocation watchPosition ONLY when explicitly invoked by user action.
 * Always returns a stop() handle that calls clearWatch.
 */
export function startGpsWatch(callbacks: GpsWatchCallbacks): GpsWatcher {
  if (!isGeolocationAvailable()) {
    callbacks.onStatus('unavailable', 'Geolocation requires HTTPS (secure context) and browser support.');
    return { stop: () => undefined };
  }

  let active = true;
  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      if (!active) return;
      callbacks.onStatus('granted');
      callbacks.onPoint({
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        timestamp: pos.timestamp || Date.now(),
        accuracyM: pos.coords.accuracy,
        speedMps:
          pos.coords.speed !== null && Number.isFinite(pos.coords.speed) && pos.coords.speed >= 0
            ? pos.coords.speed
            : undefined,
      });
    },
    (err) => {
      if (!active) return;
      if (err.code === err.PERMISSION_DENIED) {
        callbacks.onStatus('denied', 'Location permission denied. Timer-only recording continues.');
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        callbacks.onStatus('unavailable', 'Location signal unavailable right now.');
      } else {
        callbacks.onStatus('unavailable', 'Location request timed out.');
      }
    },
    {
      enableHighAccuracy: true,
      maximumAge: 5_000,
      timeout: 15_000,
    },
  );

  return {
    stop: () => {
      active = false;
      try {
        navigator.geolocation.clearWatch(watchId);
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}
