/**
 * Clockwork Wingman boss retrofit (Phase 7a): an autonomous brass drone that orbits beside
 * the player, aims at the nearest enemy within 620px, and fires its assigned gun chain at
 * 80% power independently of the main barrel (never incrementing `world.volleyCount`).
 */

import type { EngineRuntime } from '../engine/runtime';
import { emitCastNode } from './emitCast';

export const WINGMAN_RANGE_PX = 620;
export const WINGMAN_MIN_RELOAD_SEC = 0.35;
export const WINGMAN_POWER_MULT = 0.8;

export function updateClockworkWingman(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const wingman = w.castPlan?.wingmanNode;
  if (!wingman) return;

  const p = w.player;
  const orbitAngle = w.totalTime * 1.9;
  w.wingmanX = p.x + Math.cos(orbitAngle) * 46;
  w.wingmanY = p.y + Math.sin(orbitAngle) * 46;

  if (w.bossIntroHoldTimer > 0) return;

  w.wingmanFireTimer -= dt;
  if (w.wingmanFireTimer > 0) return;

  // Find nearest living enemy within 620px
  let bestEnemy = null;
  let bestDist2 = WINGMAN_RANGE_PX * WINGMAN_RANGE_PX;
  for (let i = 0; i < w.enemies.length; i += 1) {
    const e = w.enemies[i];
    if (e.hp <= 0) continue;
    const dx = e.x - w.wingmanX;
    const dy = e.y - w.wingmanY;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist2) {
      bestDist2 = d2;
      bestEnemy = e;
    }
  }
  if (!bestEnemy) {
    w.wingmanFireTimer = Math.min(w.wingmanFireTimer, 0.08);
    return;
  }

  w.wingmanAngle = Math.atan2(bestEnemy.y - w.wingmanY, bestEnemy.x - w.wingmanX);
  w.wingmanFireTimer = Math.max(WINGMAN_MIN_RELOAD_SEC, wingman.fireIntervalSec);

  // Fire independently without touching world.volleyCount. Repeats belong to the same volley.
  const rootShotId = w.nextRootShotId;
  emitCastNode(w, wingman, w.wingmanX, w.wingmanY, w.wingmanAngle, 1.0, -1, rt.onEnemyDeath);
  const repeats = Math.max(1, wingman.burstRepeats);
  for (let r = 1; r < repeats; r += 1) {
    w.delayedMythicCasts.push({
      delay: r * 0.07,
      node: wingman,
      spreadScale: 1.0,
      damageScale: 1.0,
      suppressTriggers: false,
      isGhost: false,
      singleShotOnly: false,
      originOffsetX: 0,
      originOffsetY: 0,
      fixedOrigin: true,
      fixedX: w.wingmanX,
      fixedY: w.wingmanY,
      fixedAngle: w.wingmanAngle,
      rootShotId,
    });
  }
}

export function drawClockworkWingman(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Brass rotor halo
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 12 + Math.sin(time * 16) * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  // Mini fuselage
  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = '#1C1108';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-7, -6);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Brass nose core
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(2, 0, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
