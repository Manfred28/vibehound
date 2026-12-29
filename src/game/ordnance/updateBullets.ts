/**
 * Per-tick player bullet loop.
 */
import {
  EnemyUnit,
  EngineWorldState,
  PLAYER_BULLET_CAP,
  PlayerBullet,
  findNearestEnemy,
  spawnExplosionParticles,
} from '../engineState';
import { reaimBallLightning, tickBallLightning } from './ballLightning';
import {
  hitOverlappingEnemies,
  resolveArenaWalls,
  tryMineProximityBlast,
} from './bulletCollisions';
import {
  applyBulletHoming,
  moveBullet,
  resolveBulletFlightKind,
  steerBullet,
} from './bulletFlight';
import { spawnBulletFlightSparks } from './bulletFlightSparks';
import { BULLET_FUSE_HANDLERS, resolveBulletFuseKind } from './bulletFuses';
import { releasePlayerBullet } from './bulletPool';
import {
  fireExpireTriggers,
  tickBulletPulseTriggers,
  tickFlightTriggers,
  triggerBulletOnKill,
} from './bulletTriggers';
import { clearEnemyBulletsWithChaff } from './chaff';
import { isOrbiting, launchOrbiter } from './orbitFlight';
import { burstFlakShell, isFlakShell, tryFlakBurst } from './flakBurst';
import { updateSirenDrops } from './sirenDrops';

/** Fuse end: a Ball Lightning with re-aims left lives on, everything else detonates and is released. */
function expireBullet(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (b.projectileType === 'ball_lightning' && b.ballReaimBounces > 0) {
    reaimBallLightning(world, b, onEnemyDeath);
    return;
  }
  const handleDetKill = (victim: EnemyUnit): void => {
    triggerBulletOnKill(world, b, victim, onEnemyDeath);
    onEnemyDeath(victim);
  };
  // Airburst Flak, Napalm, Sky-Mine, Magneto-Snare, Magma Mortar & Cryo-Spire detonate cleanly at fuse end!
  const fuseKind = resolveBulletFuseKind(b);
  if (fuseKind) {
    BULLET_FUSE_HANDLERS[fuseKind](world, b, handleDetKill);
  }
  // The pellets carry the links on.
  if (isFlakShell(b)) {
    releasePlayerBullet(world, b);
    return;
  }
  const expireTarget = findNearestEnemy(world, b.x, b.y, -1);
  const expireAim = expireTarget
    ? Math.atan2(expireTarget.y - b.y, expireTarget.x - b.x)
    : b.angle;
  fireExpireTriggers(world, b, expireAim, -1, onEnemyDeath);
  releasePlayerBullet(world, b);
}

/**
 * Orbs ignore walls and would drift out of sight before their fuse ends. One that carries an On-Expire
 * link ends (or re-aims) at the arena edge instead, so its payload goes off where it can hit.
 */
function endBallAtArenaEdge(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
  const ab = world.arenaBounds;
  const inside = b.x >= ab.minX + 4 && b.x <= ab.maxX - 4 && b.y >= ab.minY + 4 && b.y <= ab.maxY - 4;
  if (inside || !b.triggers.some((t) => t.event === 'onExpire')) return false;
  b.x = Math.max(ab.minX + 5, Math.min(ab.maxX - 5, b.x));
  b.y = Math.max(ab.minY + 5, Math.min(ab.maxY - 5, b.y));
  expireBullet(world, b, onEnemyDeath);
  return true;
}

/** A shell with no bounces left bursts at the edge, so boomerang pellets can still turn there. */
function burstAtWall(world: EngineWorldState, b: PlayerBullet): boolean {
  const ab = world.arenaBounds;
  const inside = b.x >= ab.minX + 4 && b.x <= ab.maxX - 4 && b.y >= ab.minY + 4 && b.y <= ab.maxY - 4;
  if (inside || b.bounces > 0) return false;
  b.x = Math.max(ab.minX + 5, Math.min(ab.maxX - 5, b.x));
  b.y = Math.max(ab.minY + 5, Math.min(ab.maxY - 5, b.y));
  burstFlakShell(world, b);
  releasePlayerBullet(world, b);
  return true;
}

export function updatePlayerBullets(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  // Advance global Propwash Chaff 1-second bullet-clear window
  world.chaffClearWindowTimer += dt;
  if (world.chaffClearWindowTimer >= 1.0) {
    world.chaffClearWindowTimer -= 1.0;
    world.chaffClearsThisSec = 0;
  }

  // Advance Dive-Siren artillery sky-drops cleanly within the bullet update pass
  updateSirenDrops(world, dt, onEnemyDeath);

  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    const b = world.playerBullets[i];
    if (!b.active) continue;

    b.age += dt;
    if (b.bounceTriggerIcd > 0) {
      b.bounceTriggerIcd = Math.max(0, b.bounceTriggerIcd - dt);
    }
    if (b.age >= b.lifetime) {
      if (isOrbiting(b) && b.orbitFlightSec > 0) {
        launchOrbiter(world, b);
        continue;
      }
      expireBullet(world, b, onEnemyDeath);
      continue;
    }

    const kind = resolveBulletFlightKind(b);
    const fromX = b.x;
    const fromY = b.y;
    if (!steerBullet(world, b, kind, dt, onEnemyDeath)) continue;

    // Ensure special-flight projectiles (Glaive, Mine, Pincer, Spire, Bellows, Wasp) still ignite Delayed Afterburner damage bonus
    if (b.afterburnerDelay > 0 && !b.afterburnerIgnited && b.age >= b.afterburnerDelay) {
      b.afterburnerIgnited = true;
      b.damage = Math.max(2, Math.round(b.baseDamage * (1 + b.afterburnerDamageBonus)));
      spawnExplosionParticles(world, b.x, b.y, '#FB923C', 5);
    }

    // Check rhythmic Pulse Relay (onTimer) triggers mid-flight (up to maxPulses per shot)
    tickBulletPulseTriggers(world, b, dt, onEnemyDeath, 26, true);

    applyBulletHoming(world, b, kind, dt);
    moveBullet(b, kind, dt);
    b.flownPx += Math.hypot(b.x - fromX, b.y - fromY);
    tickFlightTriggers(world, b, onEnemyDeath);
    clearEnemyBulletsWithChaff(world, b);
    spawnBulletFlightSparks(world, b, dt);
    if (b.projectileType === 'ball_lightning') tickBallLightning(world, b, dt, onEnemyDeath);
    if (kind === 'ball' && endBallAtArenaEdge(world, b, onEnemyDeath)) continue;
    if (isFlakShell(b) && burstAtWall(world, b)) continue;
    if (!resolveArenaWalls(world, b, kind, onEnemyDeath)) continue;

    const consumed = isFlakShell(b)
      ? tryFlakBurst(world, b)
      : hitOverlappingEnemies(world, b, kind, onEnemyDeath) || tryMineProximityBlast(world, b, onEnemyDeath);
    if (consumed) {
      releasePlayerBullet(world, b);
    }
  }
}
