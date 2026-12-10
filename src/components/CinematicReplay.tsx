import { useEffect, useMemo, useState } from 'react';
import { Box, Pause, Play, RotateCcw } from 'lucide-react';
import { formatDurationClock } from '../domain/metrics';
import {
  formatDistance,
  formatSpeed,
  haversineMeters,
  projectRouteToSvg,
} from '../domain/routeMath';
import type { Route, RoutePoint, UnitSystem } from '../domain/types';

interface CinematicReplayProps {
  route: Route;
  units: UnitSystem;
  title?: string;
}

interface ReplayFrame {
  lat: number;
  lon: number;
  elapsedSec: number;
  distanceM: number;
  speedMps: number;
  bearingDeg: number;
  progress: number;
}

const TILE_SIZE = 256;

function lonToWorldX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * Math.pow(2, zoom) * TILE_SIZE;
}

function latToWorldY(lat: number, zoom: number): number {
  const clamped = Math.max(-85.0511, Math.min(85.0511, lat));
  const rad = (clamped * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    Math.pow(2, zoom) *
    TILE_SIZE
  );
}

function computeBearingDeg(a: RoutePoint, b: RoutePoint): number {
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function CinematicReplay({ route, units, title }: CinematicReplayProps) {
  const [playing, setPlaying] = useState(true);
  const [is3D, setIs3D] = useState(true);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 4>(2);
  const [progress, setProgress] = useState(0);
  const [tileError, setTileError] = useState(false);

  const frames = useMemo<ReplayFrame[]>(() => {
    const pts: RoutePoint[] = route.segments.flat();
    if (pts.length === 0) return [];
    const t0 = pts[0]!.timestamp;
    let cumDist = 0;
    const out: ReplayFrame[] = [];

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const prev = i > 0 ? pts[i - 1]! : p;
      const next = i + 1 < pts.length ? pts[i + 1]! : p;
      const segDist = i > 0 ? haversineMeters(prev.lat, prev.lon, p.lat, p.lon) : 0;
      cumDist += segDist;
      const dtSec = i > 0 ? Math.max(1, (p.timestamp - prev.timestamp) / 1000) : 1;
      const spd = p.speedMps ?? (i > 0 ? segDist / dtSec : 0);
      const bearingDeg = i + 1 < pts.length ? computeBearingDeg(p, next) : computeBearingDeg(prev, p);

      out.push({
        lat: p.lat,
        lon: p.lon,
        elapsedSec: Math.max(0, Math.round((p.timestamp - t0) / 1000)),
        distanceM: cumDist,
        speedMps: spd,
        bearingDeg,
        progress: pts.length > 1 ? i / (pts.length - 1) : 1,
      });
    }
    return out;
  }, [route.segments]);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const interval = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + 0.012 * speedMult;
        if (next >= 1) {
          setPlaying(false);
          return 1;
        }
        return next;
      });
    }, 50);
    return () => window.clearInterval(interval);
  }, [playing, speedMult, frames.length]);

  const currentFrame = useMemo<ReplayFrame | null>(() => {
    if (frames.length === 0) return null;
    if (frames.length === 1) return frames[0]!;
    const scaled = progress * (frames.length - 1);
    const idx = Math.min(frames.length - 2, Math.floor(scaled));
    const frac = scaled - idx;
    const a = frames[idx]!;
    const b = frames[idx + 1]!;
    return {
      lat: a.lat + (b.lat - a.lat) * frac,
      lon: a.lon + (b.lon - a.lon) * frac,
      elapsedSec: Math.round(a.elapsedSec + (b.elapsedSec - a.elapsedSec) * frac),
      distanceM: a.distanceM + (b.distanceM - a.distanceM) * frac,
      speedMps: a.speedMps + (b.speedMps - a.speedMps) * frac,
      bearingDeg: a.bearingDeg + (b.bearingDeg - a.bearingDeg) * frac,
      progress,
    };
  }, [frames, progress]);

  // Larger stage so rotated 3D perspective never shows empty corners
  const width = 680;
  const height = 420;
  const mapsApiKey = (import.meta.env.VITE_MAPS_API_KEY as string | undefined)?.trim();
  const tileTemplate =
    (import.meta.env.VITE_MAPS_TILE_URL as string | undefined)?.trim() ||
    'https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key={key}';

  const useTiles =
    Boolean(mapsApiKey) &&
    !tileError &&
    currentFrame !== null &&
    typeof navigator !== 'undefined' &&
    navigator.onLine;

  const mapCamera = useMemo(() => {
    if (!currentFrame) return null;
    if (!useTiles || !mapsApiKey) {
      const proj = projectRouteToSvg(route.segments, width, height, 60);
      const pts = route.segments.flat();
      let minLat = Infinity,
        maxLat = -Infinity,
        minLon = Infinity,
        maxLon = -Infinity;
      for (const p of pts) {
        if (p.lat < minLat) minLat = p.lat;
        if (p.lat > maxLat) maxLat = p.lat;
        if (p.lon < minLon) minLon = p.lon;
        if (p.lon > maxLon) maxLon = p.lon;
      }
      const latSpan = Math.max(0.0005, maxLat - minLat);
      const lonSpan = Math.max(0.0005, maxLon - minLon);
      const markerX = 60 + ((currentFrame.lon - minLon) / lonSpan) * (width - 120);
      const markerY = height - 60 - ((currentFrame.lat - minLat) / latSpan) * (height - 120);
      return { tiles: [], polylines: proj.polylines, marker: { x: markerX, y: markerY } };
    }

    const zoom = 16;
    const maxTileIdx = Math.pow(2, zoom) - 1;
    const camWorldX = lonToWorldX(currentFrame.lon, zoom);
    const camWorldY = latToWorldY(currentFrame.lat, zoom);
    const originX = camWorldX - width / 2;
    const originY = camWorldY - height / 2;

    const minTileX = Math.max(0, Math.floor(originX / TILE_SIZE));
    const maxTileX = Math.min(maxTileIdx, Math.floor((originX + width) / TILE_SIZE));
    const minTileY = Math.max(0, Math.floor(originY / TILE_SIZE));
    const maxTileY = Math.min(maxTileIdx, Math.floor((originY + height) / TILE_SIZE));

    const tiles: Array<{ key: string; url: string; left: number; top: number }> = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        tiles.push({
          key: `${zoom}-${tx}-${ty}`,
          url: tileTemplate
            .replace('{z}', String(zoom))
            .replace('{x}', String(tx))
            .replace('{y}', String(ty))
            .replace('{key}', encodeURIComponent(mapsApiKey)),
          left: tx * TILE_SIZE - originX,
          top: ty * TILE_SIZE - originY,
        });
      }
    }

    const polylines = route.segments
      .filter((s) => s.length > 0)
      .map((s) =>
        s
          .map(
            (p) =>
              `${(lonToWorldX(p.lon, zoom) - originX).toFixed(1)},${(latToWorldY(p.lat, zoom) - originY).toFixed(1)}`,
          )
          .join(' '),
      );

    return {
      tiles,
      polylines,
      marker: { x: width / 2, y: height / 2 },
    };
  }, [currentFrame, useTiles, mapsApiKey, tileTemplate, route.segments]);

  if (!currentFrame || !mapCamera) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-muted)]">
        No route points available for replay.
      </p>
    );
  }

  const subtleRotation = is3D ? Math.sin((currentFrame.bearingDeg * Math.PI) / 180) * 14 : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-neon)]">
            {is3D ? '3D Cinematic Flyover' : '2D Route Replay'}
          </p>
          {title && <h2 className="text-lg font-extrabold">{title}</h2>}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIs3D((v) => !v)}
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-bold hover:bg-[var(--bg-elevated)]"
          >
            <Box className="h-3.5 w-3.5 text-[var(--accent-neon)]" />
            {is3D ? '3D View' : '2D View'}
          </button>
          {route.source === 'demo' && (
            <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-[11px] font-bold text-[var(--btn-primary-bg)]">
              FICTIONAL ROUTE
            </span>
          )}
        </div>
      </div>

      {/* 3D Perspective Camera Viewport */}
      <div
        className="relative h-72 w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#101012]"
        style={{ perspective: '780px' }}
      >
        <div
          style={{
            transform: is3D
              ? `rotateX(48deg) rotateZ(${subtleRotation.toFixed(1)}deg) scale(1.45) translateY(-10px)`
              : 'rotateX(0deg) scale(1)',
            transformStyle: 'preserve-3d',
            transition: 'transform 220ms ease-out',
          }}
          className="relative h-full w-full"
        >
          {mapCamera.tiles.map((t) => (
            <img
              key={t.key}
              src={t.url}
              alt=""
              width={TILE_SIZE}
              height={TILE_SIZE}
              onError={() => setTileError(true)}
              style={{
                position: 'absolute',
                left: `${(t.left / width) * 100}%`,
                top: `${(t.top / height) * 100}%`,
                width: `${(TILE_SIZE / width) * 100}%`,
                height: `${(TILE_SIZE / height) * 100}%`,
              }}
              className="pointer-events-none select-none object-cover brightness-95"
            />
          ))}

          <svg viewBox={`0 0 ${width} ${height}`} className="relative z-10 h-full w-full">
            <defs>
              <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#FF6500" floodOpacity="0.65" />
              </filter>
            </defs>

            {mapCamera.polylines.map((pts, i) => (
              <polyline
                key={i}
                points={pts}
                fill="none"
                stroke="#FF6500"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#routeGlow)"
              />
            ))}

            {/* 3D Beacon Shadow + Pulsing Marker */}
            <circle
              cx={mapCamera.marker.x}
              cy={mapCamera.marker.y + 6}
              r="14"
              fill="#000000"
              fillOpacity="0.38"
            />
            <circle
              cx={mapCamera.marker.x}
              cy={mapCamera.marker.y}
              r="18"
              fill="#FF6500"
              fillOpacity="0.28"
            />
            <circle
              cx={mapCamera.marker.x}
              cy={mapCamera.marker.y}
              r="8.5"
              fill="#FF7417"
              stroke="#FFFFFF"
              strokeWidth="3"
            />
          </svg>
        </div>

        {/* Atmospheric 3D horizon fade */}
        {is3D && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-[#101012]/80 to-transparent" />
        )}
      </div>

      {/* Live Interpolated Telemetry */}
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
          <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">Time</p>
          <p className="mt-0.5 text-xl font-black tabular-nums">
            {formatDurationClock(currentFrame.elapsedSec)}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
          <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">Distance</p>
          <p className="mt-0.5 text-xl font-black tabular-nums">
            {formatDistance(currentFrame.distanceM, units)}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-canvas)] p-3">
          <p className="text-[11px] font-semibold uppercase text-[var(--text-muted)]">Speed</p>
          <p className="mt-0.5 text-xl font-black tabular-nums">
            {formatSpeed(currentFrame.speedMps, units)}
          </p>
        </div>
      </div>

      {/* Scrubber & Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (progress >= 1) setProgress(0);
            setPlaying((p) => !p);
          }}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--btn-primary-bg)] px-4 text-xs font-bold text-[var(--btn-primary-text)]"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? 'Pause' : progress >= 1 ? 'Replay' : 'Play'}
        </button>

        <button
          type="button"
          onClick={() => {
            setProgress(0);
            setPlaying(true);
          }}
          aria-label="Restart replay"
          className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={progress}
          aria-label="Replay timeline"
          onChange={(e) => {
            setPlaying(false);
            setProgress(Number(e.target.value));
          }}
          className="flex-1"
        />

        <div className="flex gap-1">
          {([1, 2, 4] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeedMult(s)}
              className={`min-h-9 rounded-lg border px-2.5 text-xs font-bold ${
                speedMult === s
                  ? 'border-[var(--btn-primary-bg)] bg-[var(--bg-elevated)] text-[var(--btn-primary-bg)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
