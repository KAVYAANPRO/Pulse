import type { RoutePoint } from './types';
import { isValidCoordinate } from './validation';

const EARTH_RADIUS_M = 6_371_000;
export const DEFAULT_MAX_ACCURACY_M = 50;
export const MAX_PLAUSIBLE_SPEED_MPS = 15; // ~54 km/h max for foot/casual cycling
export const STALE_SAMPLE_MS = 15_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Haversine distance in meters between two valid coordinates.
 */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

export interface PointAcceptanceResult {
  accepted: boolean;
  reason?: 'invalid-coord' | 'poor-accuracy' | 'out-of-order' | 'duplicate' | 'stationary-jitter' | 'implausible-jump';
  deltaMeters: number;
}

/**
 * Evaluates whether a new GPS sample should be appended to the current segment.
 * Rejects invalid coordinates, poor accuracy (>50m default), out-of-order/duplicate timestamps,
 * stationary jitter (movement smaller than accuracy-aware threshold), and implausible jumps.
 */
export function evaluateRoutePoint(
  candidate: RoutePoint,
  lastAccepted: RoutePoint | undefined,
  maxAccuracyM: number = DEFAULT_MAX_ACCURACY_M,
): PointAcceptanceResult {
  if (!isValidCoordinate(candidate.lat, candidate.lon) || !Number.isFinite(candidate.timestamp)) {
    return { accepted: false, reason: 'invalid-coord', deltaMeters: 0 };
  }
  if (!Number.isFinite(candidate.accuracyM) || candidate.accuracyM < 0 || candidate.accuracyM > maxAccuracyM) {
    return { accepted: false, reason: 'poor-accuracy', deltaMeters: 0 };
  }

  if (!lastAccepted) {
    return { accepted: true, deltaMeters: 0 };
  }

  const dtMs = candidate.timestamp - lastAccepted.timestamp;
  if (dtMs < 0) {
    return { accepted: false, reason: 'out-of-order', deltaMeters: 0 };
  }
  if (dtMs === 0) {
    return { accepted: false, reason: 'duplicate', deltaMeters: 0 };
  }

  const distM = haversineMeters(
    lastAccepted.lat,
    lastAccepted.lon,
    candidate.lat,
    candidate.lon,
  );

  // Accuracy-aware jitter threshold: require movement beyond combined uncertainty floor (min 4m)
  const jitterThresholdM = Math.max(4, Math.min(20, (candidate.accuracyM + lastAccepted.accuracyM) * 0.35));
  if (distM < jitterThresholdM) {
    return { accepted: false, reason: 'stationary-jitter', deltaMeters: 0 };
  }

  const dtSec = dtMs / 1000;
  const impliedSpeedMps = distM / dtSec;
  if (impliedSpeedMps > MAX_PLAUSIBLE_SPEED_MPS) {
    return { accepted: false, reason: 'implausible-jump', deltaMeters: 0 };
  }

  return { accepted: true, deltaMeters: distM };
}

/**
 * Computes total distance in meters across route segments.
 * Never bridges gaps between separate segments (e.g., across pauses or interruptions).
 */
export function computeRouteDistanceMeters(segments: readonly RoutePoint[][]): number {
  let total = 0;
  for (const segment of segments) {
    for (let i = 1; i < segment.length; i++) {
      const prev = segment[i - 1];
      const curr = segment[i];
      if (!prev || !curr) continue;
      total += haversineMeters(prev.lat, prev.lon, curr.lat, curr.lon);
    }
  }
  return total;
}

/**
 * Average speed in m/s = accepted distance / tracked active seconds.
 * Returns null if distance <= 0 or activeSeconds <= 0.
 */
export function computeAverageSpeedMps(distanceM: number, activeSeconds: number): number | null {
  if (!Number.isFinite(distanceM) || !Number.isFinite(activeSeconds) || distanceM <= 0 || activeSeconds <= 0) {
    return null;
  }
  return distanceM / activeSeconds;
}

/**
 * Pace in minutes per km = (activeSeconds / 60) / (distanceM / 1000).
 * Returns null if distance <= 0 or activeSeconds <= 0.
 */
export function computePaceMinPerKm(distanceM: number, activeSeconds: number): number | null {
  if (!Number.isFinite(distanceM) || !Number.isFinite(activeSeconds) || distanceM <= 0 || activeSeconds <= 0) {
    return null;
  }
  const km = distanceM / 1000;
  const mins = activeSeconds / 60;
  return mins / km;
}

export function formatPace(minPerKm: number | null, units: 'metric' | 'imperial' = 'metric'): string {
  if (minPerKm === null || !Number.isFinite(minPerKm) || minPerKm <= 0) return '—';
  const value = units === 'imperial' ? minPerKm * 1.609344 : minPerKm;
  const totalSec = Math.round(value * 60);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')} /${units === 'imperial' ? 'mi' : 'km'}`;
}

export function formatDistance(distanceM: number | undefined, units: 'metric' | 'imperial' = 'metric'): string {
  if (distanceM === undefined || !Number.isFinite(distanceM) || distanceM < 0) return '—';
  if (units === 'imperial') {
    const miles = distanceM / 1609.344;
    return `${miles.toFixed(2)} mi`;
  }
  const km = distanceM / 1000;
  return `${km.toFixed(2)} km`;
}

export function formatSpeed(speedMps: number | null, units: 'metric' | 'imperial' = 'metric'): string {
  if (speedMps === null || !Number.isFinite(speedMps) || speedMps < 0) return '—';
  if (units === 'imperial') {
    return `${(speedMps * 2.236936).toFixed(1)} mph`;
  }
  return `${(speedMps * 3.6).toFixed(1)} km/h`;
}

export function computeCurrentSpeedMps(
  segments: readonly RoutePoint[][],
  nowMs: number = Date.now(),
): number | null {
  const lastSeg = segments[segments.length - 1];
  if (!lastSeg || lastSeg.length === 0) return null;
  const latest = lastSeg[lastSeg.length - 1];
  if (!latest) return null;
  if (nowMs - latest.timestamp > STALE_SAMPLE_MS) return null;

  if (latest.speedMps !== undefined && Number.isFinite(latest.speedMps) && latest.speedMps >= 0) {
    return latest.speedMps;
  }
  if (lastSeg.length < 2) return null;
  const prev = lastSeg[lastSeg.length - 2];
  if (!prev) return null;
  const dtSec = (latest.timestamp - prev.timestamp) / 1000;
  if (dtSec <= 0) return null;
  return haversineMeters(prev.lat, prev.lon, latest.lat, latest.lon) / dtSec;
}

/**
 * Projects lat/lon route segments into normalized 0..100 SVG coordinates for local route schematic.
 */
export function projectRouteToSvg(
  segments: readonly RoutePoint[][],
  width = 240,
  height = 140,
  padding = 14,
): { polylines: string[]; start?: { x: number; y: number }; end?: { x: number; y: number } } {
  const allPoints = segments.flat();
  if (allPoints.length === 0) return { polylines: [] };

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const p of allPoints) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }

  const latSpan = Math.max(0.0005, maxLat - minLat);
  const lonSpan = Math.max(0.0005, maxLon - minLon);
  const innerW = width - padding * 2;
  const innerH = height - padding * 2;

  const project = (p: RoutePoint) => ({
    x: padding + ((p.lon - minLon) / lonSpan) * innerW,
    y: height - padding - ((p.lat - minLat) / latSpan) * innerH,
  });

  const polylines = segments
    .filter((seg) => seg.length > 0)
    .map((seg) =>
      seg
        .map((p) => {
          const pt = project(p);
          return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
        })
        .join(' '),
    );

  const first = allPoints[0];
  const last = allPoints[allPoints.length - 1];
  return {
    polylines,
    start: first ? project(first) : undefined,
    end: last ? project(last) : undefined,
  };
}
