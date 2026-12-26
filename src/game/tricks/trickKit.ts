/** Small shared moves, hit checks and shapes for the tricks. */
import { distToPlayerHitbox, segmentHitsPlayerHitbox } from '../world/playerHitbox';
import type { EnemyUnit } from '../world/enemyTypes';
import type { EngineWorldState } from '../world/worldTypes';

export const TURN = Math.PI * 2;

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Keeps a point inside the arena. */
export function inArena(w: EngineWorldState, x: number, y: number, pad = 50): { x: number; y: number } {
  const b = w.arenaBounds;
  return { x: clamp(x, b.minX + pad, b.maxX - pad), y: clamp(y, b.minY + pad, b.maxY - pad) };
}

export function angleTo(from: { x: number; y: number }, to: { x: number; y: number }): number {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

export function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Flies a cat towards a point at no more than `speed`. */
export function flyTo(e: EnemyUnit, x: number, y: number, speed: number, dt: number): void {
  const dist = Math.hypot(x - e.x, y - e.y);
  const step = Math.min(dist, speed * dt);
  e.vx = dist > 1 ? ((x - e.x) / dist) * speed : 0;
  e.vy = dist > 1 ? ((y - e.y) / dist) * speed : 0;
  if (dist <= 0) return;
  e.x += ((x - e.x) / dist) * step;
  e.y += ((y - e.y) / dist) * step;
}

export function touches(w: EngineWorldState, x: number, y: number, r: number): boolean {
  return distToPlayerHitbox(w.player, x, y) <= r;
}

export function lineTouches(
  w: EngineWorldState,
  a: { x: number; y: number },
  b: { x: number; y: number },
  halfWidth: number
): boolean {
  return segmentHitsPlayerHitbox(w.player, a.x, a.y, b.x, b.y, halfWidth);
}

/** Where a line from inside the arena meets its edge. */
export function edgeHit(w: EngineWorldState, x: number, y: number, angle: number): { x: number; y: number; dist: number } {
  const b = w.arenaBounds;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = cos > 0 ? (b.maxX - x) / cos : cos < 0 ? (b.minX - x) / cos : Infinity;
  const dy = sin > 0 ? (b.maxY - y) / sin : sin < 0 ? (b.minY - y) / sin : Infinity;
  const dist = Math.max(0, Math.min(dx, dy) - 18);
  return { x: x + cos * dist, y: y + sin * dist, dist };
}

export function line(
  ctx: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  color: string,
  width: number,
  alpha = 1,
  dash: number[] = []
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

export function ring(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  width: number,
  alpha = 1,
  dash: number[] = []
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TURN);
  ctx.stroke();
  ctx.restore();
}

export function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TURN);
  ctx.fill();
  ctx.restore();
}

/** A solid thing that hurts: dark rim, own colour, bright heart, like the painted bullets. */
export function shotDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  disc(ctx, x, y, r + 2, '#1C1917');
  disc(ctx, x, y, r, color);
  disc(ctx, x, y, r * 0.45, '#FFFBEB');
}

/** A narrow dart pointing along `angle`. */
export function dart(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, length: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(length / 2, 0);
  ctx.lineTo(-length / 2, -4.5);
  ctx.lineTo(-length / 2, 4.5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#1C1917';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
