import { useMemo, useState } from 'react';
import { projectRouteToSvg } from '../domain/routeMath';
import type { Route } from '../domain/types';

interface RouteSchematicProps {
  route: Route;
  label?: string;
  mapTilesOptIn?: boolean;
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

export function RouteSchematic({
  route,
  label,
  mapTilesOptIn = false,
}: RouteSchematicProps) {
  const [tileError, setTileError] = useState(false);
  const [preferSchematic, setPreferSchematic] = useState(false);

  const width = 560;
  const height = 240;
  const allPoints = useMemo(() => route.segments.flat(), [route.segments]);
  const pointCount = allPoints.length;

  const mapsApiKey = (import.meta.env.VITE_MAPS_API_KEY as string | undefined)?.trim();
  const tileTemplate =
    (import.meta.env.VITE_MAPS_TILE_URL as string | undefined)?.trim() ||
    'https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key={key}';

  const canRenderTiles =
    mapTilesOptIn &&
    !preferSchematic &&
    Boolean(mapsApiKey) &&
    pointCount > 0 &&
    !tileError &&
    typeof navigator !== 'undefined' &&
    navigator.onLine;

  // Georeferenced 3x3 Web Mercator tile grid + matching SVG polyline projection
  const mapData = useMemo(() => {
    if (!canRenderTiles || allPoints.length === 0 || !mapsApiKey) {
      return null;
    }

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

    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    const zoom = 15;
    const maxTileIdx = Math.pow(2, zoom) - 1;

    const centerWorldX = lonToWorldX(centerLon, zoom);
    const centerWorldY = latToWorldY(centerLat, zoom);
    const originX = centerWorldX - width / 2;
    const originY = centerWorldY - height / 2;

    const minTileX = Math.max(0, Math.floor(originX / TILE_SIZE));
    const maxTileX = Math.min(maxTileIdx, Math.floor((originX + width) / TILE_SIZE));
    const minTileY = Math.max(0, Math.floor(originY / TILE_SIZE));
    const maxTileY = Math.min(maxTileIdx, Math.floor((originY + height) / TILE_SIZE));

    const tiles: Array<{ key: string; url: string; left: number; top: number }> = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        const url = tileTemplate
          .replace('{z}', String(zoom))
          .replace('{x}', String(tx))
          .replace('{y}', String(ty))
          .replace('{key}', encodeURIComponent(mapsApiKey));
        tiles.push({
          key: `${zoom}-${tx}-${ty}`,
          url,
          left: tx * TILE_SIZE - originX,
          top: ty * TILE_SIZE - originY,
        });
      }
    }

    const polylines = route.segments
      .filter((seg) => seg.length > 0)
      .map((seg) =>
        seg
          .map((p) => {
            const px = lonToWorldX(p.lon, zoom) - originX;
            const py = latToWorldY(p.lat, zoom) - originY;
            return `${px.toFixed(1)},${py.toFixed(1)}`;
          })
          .join(' '),
      );

    const first = allPoints[0];
    const last = allPoints[allPoints.length - 1];
    return {
      tiles,
      polylines,
      start: first
        ? { x: lonToWorldX(first.lon, zoom) - originX, y: latToWorldY(first.lat, zoom) - originY }
        : undefined,
      end: last
        ? { x: lonToWorldX(last.lon, zoom) - originX, y: latToWorldY(last.lat, zoom) - originY }
        : undefined,
    };
  }, [canRenderTiles, allPoints, mapsApiKey, tileTemplate, route.segments]);

  const schematicData = useMemo(
    () => projectRouteToSvg(route.segments, width, height, 24),
    [route.segments],
  );

  const activeSvg = mapData ?? schematicData;

  if (pointCount === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-center text-sm text-[var(--text-muted)]">
        No accepted route points recorded yet.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span className="font-semibold uppercase tracking-wide">
          {mapData
            ? route.source === 'demo'
              ? 'Simulated Route on MapTiler'
              : 'Live GPS Route on MapTiler'
            : route.source === 'demo'
              ? 'Simulated Route Schematic'
              : 'Local Route Schematic'}
        </span>
        <div className="flex items-center gap-2">
          <span className="tabular-nums">
            {route.segments.length} {route.segments.length === 1 ? 'segment' : 'segments'} · {pointCount} pts
          </span>
          {mapTilesOptIn && mapsApiKey && (
            <button
              type="button"
              onClick={() => setPreferSchematic((v) => !v)}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {preferSchematic ? 'Show Map' : 'Schematic'}
            </button>
          )}
        </div>
      </div>

      <div className="relative h-56 w-full overflow-hidden rounded-lg bg-[var(--bg-surface)]">
        {mapData &&
          mapData.tiles.map((t) => (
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

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="relative z-10 h-full w-full"
          role="img"
          aria-label={label ?? `Route map with ${pointCount} points`}
        >
          {!mapData && (
            <>
              <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="var(--border-subtle)" strokeDasharray="4 4" strokeWidth="1" />
              <line x1={width / 2} y1="0" x2={width / 2} y2={height} stroke="var(--border-subtle)" strokeDasharray="4 4" strokeWidth="1" />
            </>
          )}

          {activeSvg.polylines.map((points, idx) => (
            <polyline
              key={idx}
              points={points}
              fill="none"
              stroke="var(--accent-neon)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {activeSvg.start && (
            <circle cx={activeSvg.start.x} cy={activeSvg.start.y} r="6" fill="var(--status-success)" stroke="#ffffff" strokeWidth="2" />
          )}
          {activeSvg.end && (
            <circle cx={activeSvg.end.x} cy={activeSvg.end.y} r="6" fill="var(--btn-primary-bg)" stroke="#ffffff" strokeWidth="2" />
          )}
        </svg>
      </div>

      <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
        {mapData
          ? '© MapTiler © OpenStreetMap contributors'
          : 'Local vector schematic only (no external basemap or location transmission).'}
      </p>
    </div>
  );
}
