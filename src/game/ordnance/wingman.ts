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

  // Subtle ticking brass clockwork escapement ring (world-space)
  ctx.save();
  ctx.rotate(time * 2.1);
  ctx.strokeStyle = 'rgba(245, 176, 65, 0.36)';
  ctx.lineWidth = 1.3;
  ctx.setLineDash([3.5, 4.5]);
  ctx.beginPath();
  ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.rotate(angle);

  // Warm brass glow beneath fuselage
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
  glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();

  // Rear horizontal stabilizer (tailplane)
  ctx.fillStyle = '#B45309';
  ctx.strokeStyle = '#1C1108';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-12, -5.8, 4.2, 11.6, 1.6);
  ctx.fill();
  ctx.stroke();

  // Riveted tapered copper-brass fuselage
  const bodyGrad = ctx.createLinearGradient(-11, -3.5, 11, 3.5);
  bodyGrad.addColorStop(0, '#92400E');
  bodyGrad.addColorStop(0.5, '#F59E0B');
  bodyGrad.addColorStop(1, '#FDE68A');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#1C1108';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(11.5, 0);
  ctx.quadraticCurveTo(7.5, -3.6, -1.5, -3.2);
  ctx.lineTo(-11.5, -1.5);
  ctx.lineTo(-11.5, 1.5);
  ctx.lineTo(-1.5, 3.2);
  ctx.quadraticCurveTo(7.5, 3.6, 11.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swept miniature biplane upper wing with brass rib shading
  const wingGrad = ctx.createLinearGradient(-2, -13, 5, 13);
  wingGrad.addColorStop(0, '#D97706');
  wingGrad.addColorStop(0.5, '#FCD34D');
  wingGrad.addColorStop(1, '#B45309');
  ctx.fillStyle = wingGrad;
  ctx.strokeStyle = '#1C1108';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-1.8, -12.6, 6.2, 25.2, 2.8);
  ctx.fill();
  ctx.stroke();

  // Twin miniature Winghound wing roundels
  for (const wy of [-8.2, 8.2]) {
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.arc(1.3, wy, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(1.3, wy, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brass clockwork wind-up key & glowing emerald optical lens cockpit
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(2.5, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(2.9, -0.4, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Spinning nose propeller blur disc
  const propHalf = 4.5 + Math.sin(time * 52) * 2.2;
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(12.6, -propHalf);
  ctx.lineTo(12.6, propHalf);
  ctx.stroke();

  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(11.8, 0, 1.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
