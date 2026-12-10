import { useId } from 'react';

interface PulseLogoProps {
  className?: string;
  withBadge?: boolean;
}

/**
 * Crisp vector PULSE "P" monogram inspired by the slanted P + ECG pulse + orbital arcs mark.
 * Renders only the P emblem (no wordmark text) with unique gradient IDs per instance.
 */
export function PulseLogo({ className = 'h-10 w-10', withBadge = true }: PulseLogoProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `pulse-grad-${uid}`;
  const arcGradId = `pulse-arc-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="16" y1="12" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFB74D" />
          <stop offset="48%" stopColor="#FF6500" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
        <linearGradient id={arcGradId} x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF9E40" />
          <stop offset="50%" stopColor="#FF6500" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>

      {withBadge && (
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          fill="#141417"
          stroke="#2E2E36"
          strokeWidth="1.5"
        />
      )}

      {/* Top & bottom sweeping orbital arcs */}
      <path
        d="M11 26C13.5 14.5 23.5 7.5 35 8.5C43.5 9.2 50.5 14.5 53.5 22"
        stroke={`url(#${arcGradId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M53 37C50.5 48.5 40.5 55.5 29 54.5C22.5 53.9 17 50.5 13.5 45.5"
        stroke={`url(#${arcGradId})`}
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Slanted athletic "P" silhouette */}
      <path
        d="M23.5 16H38.5C45.5 16 49.5 20.5 48.2 27.5C46.9 34.8 41.2 39 33.8 39H28.2L26.5 33.5H33.5C37.5 33.5 40.2 31.2 40.8 27.5C41.4 23.9 39.4 22 35.6 22H29L22.2 49.5L15.2 52L23.5 16Z"
        fill={`url(#${gradId})`}
      />

      {/* Crisp ECG pulse line cutting across the P */}
      <path
        d="M11 32.5H23.5L26.8 24.5L31.2 40.5L35 28L37.8 32.5H50"
        stroke="#141417"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 32.5H23.5L26.8 24.5L31.2 40.5L35 28L37.8 32.5H50"
        stroke={`url(#${gradId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
