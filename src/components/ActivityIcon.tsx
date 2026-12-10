import {
  Activity as ActivityIconSvg,
  Bike,
  Dumbbell,
  Flame,
  Footprints,
  Mountain,
  Music,
  Sparkles,
  Trophy,
  Waves,
} from 'lucide-react';

export function ActivityIcon({ typeId, className = 'h-5 w-5' }: { typeId: string; className?: string }) {
  switch (typeId) {
    case 'walking':
    case 'hiking':
      return typeId === 'hiking' ? (
        <Mountain className={className} aria-hidden="true" />
      ) : (
        <Footprints className={className} aria-hidden="true" />
      );
    case 'running':
    case 'track-run':
    case 'treadmill':
      return <Flame className={className} aria-hidden="true" />;
    case 'outdoor-cycling':
    case 'indoor-cycling':
      return <Bike className={className} aria-hidden="true" />;
    case 'pool-swim':
    case 'open-water-swim':
      return <Waves className={className} aria-hidden="true" />;
    case 'circuit-training':
    case 'weight-machine':
    case 'elliptical':
      return <Dumbbell className={className} aria-hidden="true" />;
    case 'yoga':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'sports':
      return <Trophy className={className} aria-hidden="true" />;
    case 'dance':
      return <Music className={className} aria-hidden="true" />;
    default:
      return <ActivityIconSvg className={className} aria-hidden="true" />;
  }
}
