export type NavDirection = 'up' | 'down' | 'left' | 'right';

export interface NavRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Picks the control a player means when pressing an arrow key: the nearest one in that
 * direction, with sideways drift costing double. Returns -1 when nothing lies that way.
 */
export function pickInDirection(
  from: NavRect,
  candidates: readonly NavRect[],
  dir: NavDirection
): number {
  const fx = from.left + from.width / 2;
  const fy = from.top + from.height / 2;
  let best = -1;
  let bestScore = Infinity;
  candidates.forEach((c, i) => {
    const dx = c.left + c.width / 2 - fx;
    const dy = c.top + c.height / 2 - fy;
    const ahead = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    const drift = Math.abs(dir === 'left' || dir === 'right' ? dy : dx);
    if (ahead <= 4) return;
    const score = ahead + drift * 2;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}
