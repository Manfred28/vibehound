import type { ChartPoint } from './skyChartLayout';

/** How long the plane must stay over a stop before it lands there. */
export const LANDING_HOLD_SEC = 1.2;

export interface ChartFlight {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Nose direction in radians: 0 is up the screen, clockwise positive. */
  heading: number;
}

export interface ChartBounds {
  width: number;
  height: number;
  /** Keeps the whole plane on the chart. */
  margin: number;
}

/** Top speed that covers the long side of the chart in about four seconds. */
export function chartTopSpeed(width: number, height: number): number {
  return Math.max(150, Math.min(380, Math.max(width, height) * 0.26));
}

function turnToward(from: number, to: number, maxStep: number): number {
  const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-maxStep, Math.min(maxStep, diff));
}

/** Advances the plane one frame. `steer` is a vector no longer than 1; zero coasts to a stop. */
export function stepChartFlight(
  plane: ChartFlight,
  steer: ChartPoint,
  dt: number,
  topSpeed: number,
  bounds: ChartBounds
): ChartFlight {
  const blend = 1 - Math.exp(-dt / 0.11);
  const vx = plane.vx + (steer.x * topSpeed - plane.vx) * blend;
  const vy = plane.vy + (steer.y * topSpeed - plane.vy) * blend;
  const rawX = plane.x + vx * dt;
  const rawY = plane.y + vy * dt;
  const x = Math.max(bounds.margin, Math.min(bounds.width - bounds.margin, rawX));
  const y = Math.max(bounds.margin, Math.min(bounds.height - bounds.margin, rawY));
  const moving = Math.hypot(steer.x, steer.y) > 0.05;
  return {
    x,
    y,
    vx: x === rawX ? vx : 0,
    vy: y === rawY ? vy : 0,
    heading: moving
      ? turnToward(plane.heading, Math.atan2(steer.x, -steer.y), dt * 11)
      : plane.heading,
  };
}

/** The closest open stop whose landing circle the plane is inside, or `null`. */
export function stopUnderPlane(
  plane: ChartPoint,
  stops: readonly { id: string; at: ChartPoint; radius: number }[]
): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  for (const stop of stops) {
    const dist = Math.hypot(plane.x - stop.at.x, plane.y - stop.at.y);
    if (dist <= stop.radius && dist < bestDist) {
      best = stop.id;
      bestDist = dist;
    }
  }
  return best;
}
