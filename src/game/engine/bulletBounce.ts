import type { EnemyBullet, EngineWorldState } from '../engineState';

/** Slowest an enemy shot may leave a wall. */
const MIN_REBOUND_SPEED = 180;
const REBOUND_SPEED_MULT = 1.05;
/** Most a rebound may bend toward the player, in radians. */
const MAX_REBOUND_BEND = 0.34;
/** Minimum seconds of flight guaranteed after an enemy shot ricochets off an arena wall. */
export const MIN_POST_BOUNCE_LIFETIME_SEC = 2.6;

/** How far from the wall an enemy shot turns around. */
export function getBouncePad(radius: number): number {
  return Math.max(12, radius + 4);
}

/** Speed of an enemy shot after it leaves a wall. */
export function getReboundSpeed(vx: number, vy: number): number {
  return Math.max(MIN_REBOUND_SPEED, Math.hypot(vx, vy) * REBOUND_SPEED_MULT);
}

/** Heading after a bounce at (x, y): the mirrored velocity, bent slightly toward the player. */
export function getReboundAngle(
  x: number,
  y: number,
  mirroredVx: number,
  mirroredVy: number,
  playerX: number,
  playerY: number
): number {
  const mirrored = Math.atan2(mirroredVy, mirroredVx);
  let diff = Math.atan2(playerY - y, playerX - x) - mirrored;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return mirrored + Math.max(-MAX_REBOUND_BEND, Math.min(MAX_REBOUND_BEND, diff * 0.4));
}

export interface WallBounceForecast {
  /** Seconds until the shot reaches the wall. */
  t: number;
  x: number;
  y: number;
  /** Touches a left or right wall. */
  hitX: boolean;
  /** Touches the top or bottom wall. */
  hitY: boolean;
  /** Heading after the bounce if the player stays where they are. */
  angle: number;
}

export function createWallBounceForecast(): WallBounceForecast {
  return { t: 0, x: 0, y: 0, hitX: false, hitY: false, angle: 0 };
}

/**
 * Where a straight-flying shot bounces next, written into `out`. False if it has no bounce left,
 * stands still, or burns out before the wall.
 */
export function forecastWallBounce(
  world: EngineWorldState,
  b: EnemyBullet,
  out: WallBounceForecast
): boolean {
  if (b.bouncesRemaining <= 0) return false;
  const bounds = world.arenaBounds;
  const pad = getBouncePad(b.radius);
  let tx = Infinity;
  let ty = Infinity;
  if (b.vx < -1) {
    const cand = (bounds.minX + pad - b.x) / b.vx;
    if (cand >= 0) tx = cand;
  } else if (b.vx > 1) {
    const cand = (bounds.maxX - pad - b.x) / b.vx;
    if (cand >= 0) tx = cand;
  }
  if (b.vy < -1) {
    const cand = (bounds.minY + pad - b.y) / b.vy;
    if (cand >= 0) ty = cand;
  } else if (b.vy > 1) {
    const cand = (bounds.maxY - pad - b.y) / b.vy;
    if (cand >= 0) ty = cand;
  }

  const t = Math.min(tx, ty);
  if (!Number.isFinite(t) || t >= b.lifetime) return false;

  out.t = t;
  out.x = b.x + b.vx * t;
  out.y = b.y + b.vy * t;
  out.hitX = tx - t < 0.01;
  out.hitY = ty - t < 0.01;
  out.angle = getReboundAngle(
    out.x,
    out.y,
    out.hitX ? -b.vx : b.vx,
    out.hitY ? -b.vy : b.vy,
    world.player.x,
    world.player.y
  );
  return true;
}
