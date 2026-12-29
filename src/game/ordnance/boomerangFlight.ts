/**
 * Boomerang Vane: a shot turns back when it hits or runs out of range, and flies at where the plane
 * was. Dodged or caught, it goes out again at the nearest enemy, but a catch costs as
 * much damage as a hit, so that parking does not pay (ORD-R7).
 */
import {
  EngineWorldState,
  PlayerBullet,
  findNearestEnemy,
  spawnExplosionParticles,
} from '../engineState';

const MAX_THROW_PX = 520;
/** How far a dodged shot flies past the place it aimed at before it turns again. */
const OVERSHOOT_PX = 110;
const CATCH_RADIUS = 26;
/** Share of its damage a shot keeps at a turn if it hit something since the last one, or was caught. */
export const BOOMERANG_TURN_POWER = 0.3;
const TURN_COLOR = '#FDE68A';

/** True until its last turn is spent and it is on no way back: such a shot does not end on a hit. */
export function isBoomerangFlying(b: PlayerBullet): boolean {
  return b.boomerangThrowPx > 0 && (b.boomerangReturning || b.boomerangTurnsLeft > 0);
}

export function startBoomerang(b: PlayerBullet): void {
  b.boomerangThrowPx = Math.min(MAX_THROW_PX, b.baseSpeed * (b.lifetime - b.age));
  b.boomerangPierce = b.pierce;
  startLeg(b, b.boomerangThrowPx);
}

function startLeg(b: PlayerBullet, px: number): void {
  b.boomerangLegPx = px;
  b.boomerangLegStartPx = b.flownPx;
  // The leg ends by distance. This only catches a shot that gets stuck.
  b.lifetime = b.age + 4;
}

/** Turns the shot around. `hitEnemyId` is the enemy it bounced off, or -1. False when no turn is left. */
export function turnBoomerang(world: EngineWorldState, b: PlayerBullet, hitEnemyId: number): boolean {
  if (b.boomerangTurnsLeft <= 0) return false;
  b.boomerangTurnsLeft -= 1;
  b.boomerangReturning = !b.boomerangReturning;
  if (b.boomerangHitThisLeg) b.damage = Math.max(2, Math.round(b.damage * BOOMERANG_TURN_POWER));
  b.boomerangHitThisLeg = false;
  b.pierce = b.boomerangPierce;
  b.homingTurnUsedRad = 0;
  b.hitEnemyIds.length = 0;
  b.lastHitEnemyId = hitEnemyId;
  if (hitEnemyId >= 0) b.hitEnemyIds.push(hitEnemyId);

  if (b.boomerangReturning) {
    const dx = world.player.x - b.x;
    const dy = world.player.y - b.y;
    b.angle = Math.atan2(dy, dx);
    startLeg(b, Math.hypot(dx, dy) + OVERSHOOT_PX);
  } else {
    const target = findNearestEnemy(world, b.x, b.y, -1);
    b.angle = target ? Math.atan2(target.y - b.y, target.x - b.x) : b.angle + Math.PI;
    startLeg(b, b.boomerangThrowPx);
  }
  spawnExplosionParticles(world, b.x, b.y, TURN_COLOR, 3);
  return true;
}

function endFlight(b: PlayerBullet): void {
  b.boomerangTurnsLeft = 0;
  b.boomerangReturning = false;
  b.age = b.lifetime;
}

/** The arena edge turns a boomerang like the end of its range does. */
export function turnBoomerangAtWall(world: EngineWorldState, b: PlayerBullet): void {
  if (!turnBoomerang(world, b, -1)) endFlight(b);
}

/** Slows into each turn and speeds up out of it. Returns false when the flight is over. */
export function flyBoomerang(world: EngineWorldState, b: PlayerBullet): boolean {
  if (b.boomerangReturning) {
    const dx = world.player.x - b.x;
    const dy = world.player.y - b.y;
    if (dx * dx + dy * dy <= CATCH_RADIUS * CATCH_RADIUS) {
      if (!turnBoomerang(world, b, -1)) {
        endFlight(b);
        return false;
      }
      b.damage = Math.max(2, Math.round(b.damage * BOOMERANG_TURN_POWER));
    }
  }
  if (b.flownPx - b.boomerangLegStartPx >= b.boomerangLegPx && !turnBoomerang(world, b, -1)) {
    endFlight(b);
    return false;
  }
  const flown = b.flownPx - b.boomerangLegStartPx;
  const left = b.boomerangLegPx - flown;
  const isFirstLeg = b.boomerangLegStartPx === 0;
  const easeOut = isFirstLeg ? 1 : Math.min(1, 0.4 + flown / 120);
  const easeIn = Math.min(1, 0.35 + left / 140);
  b.speed = b.baseSpeed * Math.min(easeOut, easeIn);
  b.vx = Math.cos(b.angle) * b.speed;
  b.vy = Math.sin(b.angle) * b.speed;
  return true;
}
