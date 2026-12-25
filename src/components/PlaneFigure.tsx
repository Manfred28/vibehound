import type { StarterPlaneId } from '../game/types';
import { useChromaCutoutUrl } from '../hooks/useChromaCutout';
import { PLANE_SPRITE_BY_PLANE } from './TactileChrome';

/** Planes whose painting leaves the propeller off, and where on the nose it belongs. */
const PROPELLER_SPOT: Partial<Record<StarterPlaneId, { top: string; width: string }>> = {
  broadhead: { top: '7%', width: '46%' },
  swift: { top: '6%', width: '40%' },
};

/** A starter plane seen from above, with a turning propeller where the painting has none. */
export function PlaneFigure({
  planeId,
  fit,
  className = '',
  alt = '',
}: {
  planeId: StarterPlaneId;
  /** Which side of the box the plane fills; the other follows its proportions. */
  fit: 'width' | 'height';
  className?: string;
  alt?: string;
}) {
  const url = useChromaCutoutUrl(PLANE_SPRITE_BY_PLANE[planeId]);
  if (!url) return null;
  const spot = PROPELLER_SPOT[planeId];
  return (
    <span className={`relative inline-block ${className}`}>
      {spot && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 12"
          className="plane-propeller absolute left-1/2"
          style={{ top: spot.top, width: spot.width }}
        >
          <ellipse cx="50" cy="6" rx="49" ry="5" fill="#F5DFA6" opacity="0.28" />
          <g className="plane-propeller-blades">
            <path d="M50 4C36 0 14 0 3 5C1 6 2 9 5 9C20 10 38 9 50 8Z" fill="#A9783A" stroke="#2B1705" strokeWidth="1.2" />
            <path d="M50 4C64 0 86 0 97 5C99 6 98 9 95 9C80 10 62 9 50 8Z" fill="#C79449" stroke="#2B1705" strokeWidth="1.2" />
          </g>
        </svg>
      )}
      <img
        src={url}
        alt={alt}
        draggable={false}
        className={`relative block max-w-none ${fit === 'height' ? 'h-full w-auto' : 'w-full h-auto'} ${
          // Barnaby's scarf runs off the bottom of the painting
          planeId === 'terrier' ? '[mask-image:linear-gradient(#000_86%,transparent)]' : ''
        }`}
      />
    </span>
  );
}
