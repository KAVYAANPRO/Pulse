import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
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
  progress: number; // 0..1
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

export function CinematicReplay({ route, units, title }: CinematicReplayProps) {
  const [playing, setPlaying] = useState(true);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 4>(2);
  const [progress, setProgress] = useState(0); // 0..1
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
      const segDist = i > 0 ? haversineMeters(prev.lat, prev.lon, p.lat, p.lon) : 0;
      cumDist += segDist;
      const dtSec = i > 0 ? Math.max(1, (p.timestamp - prev.timestamp) / 1000) : 1;
      const spd = p.speedMps ?? (i > 0 ? segDist / dtSec : 0);

      out.push({
        lat: p.lat,
        lon: p.lon,
        elapsedSec: Math.max(0, Math.round((p.timestamp - t0) / 1000)),
        distanceM: cumDist,
        speedMps: spd,
        progress: pts.length > 1 ? i / (pts.length - 1) : 1,
      });
    }
    return out;
  }, [route.segments]);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const interval = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + 0.015 * speedMult;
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
      progress,
    };
  }, [frames, progress]);

  const width = 560;
  const height = 260;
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
      const proj = projectRouteToSvg(route.segments, width, height, 28);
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
      const markerX = 28 + ((currentFrame.lon - minLon) / lonSpan) * (width - 56);
      const markerY = height - 28 - ((currentFrame.lat - minLat) / latSpan) * (height - 56);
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-neon)]">
            Cinematic Workout Replay
          </p>
          {title && <h2 className="text-lg font-extrabold">{title}</h2>}
        </div>
        {route.source === 'demo' && (
          <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-[11px] font-bold text-[var(--btn-primary-bg)]">
            FICTIONAL ROUTE REPLAY
          </span>
        )}
      </div>

      {/* Following Map Camera */}
      <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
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
            className="pointer-events-none select-none object-cover"
          />
        ))}

        <svg viewBox={`0 0 ${width} ${height}`} className="relative z-10 h-full w-full">
          {mapCamera.polylines.map((pts, i) => (
            <polyline
              key={i}
              points={pts}
              fill="none"
              stroke="var(--accent-neon)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.85"
            />
          ))}
          {/* Animated marker halo + core */}
          <circle
            cx={mapCamera.marker.x}
            cy={mapCamera.marker.y}
            r="14"
            fill="var(--accent-neon)"
            fillOpacity="0.28"
          />
          <circle
            cx={mapCamera.marker.x}
            cy={mapCamera.marker.y}
            r="7"
            fill="var(--accent-neon)"
            stroke="#ffffff"
            strokeWidth="2.5"
          />
        </svg>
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
