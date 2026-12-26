/**
 * Orbit Gimbal: shots circle the plane, or the shot that carries them, then fly at the nearest enemy.
 *
 * An orbiter spends pierce like any other shot, so a shot without pierce is gone after one hit.
 */
import {
  EngineWorldState,
  PLAYER_BULLET_CAP,
  PlayerBullet,
  findNearestEnemy,
} from '../engineState';
import type { CastNode } from '../types';
import { startBoomerang } from './boomerangFlight';

export const PLANE_ORBIT_RADIUS = 120;
export const PLANE_ORBIT_SPEED = 4.4;
const SHOT_ORBIT_RADIUS = 44;
const SHOT_ORBIT_SPEED = 10;
/** Seconds a shot circles the plane before it flies off. */
export const PLANE_ORBIT_SEC = 2.5;
/** Shots circling the plane at once. One more sends the oldest off early, so no damage is lost. */
export const MAX_PLANE_ORBITERS = 12;
/** A piercing orbiter hits the same enemy again after this long. */
export const ORBIT_REHIT_SEC = 0.5;
/** Damage of repeat hits, on the circle or when flying off, so pierce does not multiply damage at point-blank range. */
export const ORBIT_REPEAT_POWER = 0.5;
/** Seconds to swing out from the muzzle to the full circle. */
const ORBIT_WIDEN_SEC = 0.25;
/** A carried shot leaves with its carrier, whenever that is. */
const CARRIED_LIFETIME_SEC = 30;

export function isOrbiting(b: PlayerBullet): boolean {
  return b.orbitRadius > 0 && !b.orbitDetached;
}

function isCarrierGone(b: PlayerBullet): boolean {
  return b.orbitCarrier !== null && (!b.orbitCarrier.active || b.orbitCarrier.serial !== b.orbitCarrierSerial);
}

/** Puts a freshly written bullet on its circle. */
export function startOrbit(
  world: EngineWorldState,
  b: PlayerBullet,
  node: CastNode,
  carrier: PlayerBullet | null,
  startAngle: number
): void {
  if (!carrier) launchOldestOverCap(world, b);
  b.orbitCarrier = carrier;
  b.orbitCarrierSerial = carrier ? carrier.serial : 0;
  b.orbitRadius = carrier ? SHOT_ORBIT_RADIUS : PLANE_ORBIT_RADIUS;
  b.orbitAngularSpeed = carrier ? SHOT_ORBIT_SPEED : PLANE_ORBIT_SPEED;
  b.orbitAngle = startAngle;
  // Mines and Ball Lightning live out their own fuse on the circle instead of flying off.
  if (!node.isMine && !node.isBallLightning) {
    b.orbitFlightSec = node.lifetime;
    b.lifetime = carrier ? CARRIED_LIFETIME_SEC : PLANE_ORBIT_SEC;
  }
  placeOnCircle(world, b);
}

function launchOldestOverCap(world: EngineWorldState, added: PlayerBullet): void {
  let live = 0;
  let oldest: PlayerBullet | null = null;
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    const b = world.playerBullets[i];
    if (!b.active || b === added || b.orbitCarrier || !isOrbiting(b) || b.orbitFlightSec <= 0) continue;
    live += 1;
    if (!oldest || b.age > oldest.age) oldest = b;
  }
  if (oldest && live >= MAX_PLANE_ORBITERS) launchOrbiter(world, oldest);
}

function placeOnCircle(world: EngineWorldState, b: PlayerBullet): void {
  const anchor = b.orbitCarrier ?? world.player;
  const radius = b.orbitRadius * Math.min(1, 0.25 + (0.75 * b.age) / ORBIT_WIDEN_SEC);
  b.x = anchor.x + Math.cos(b.orbitAngle) * radius;
  b.y = anchor.y + Math.sin(b.orbitAngle) * radius;
  b.angle = b.orbitAngle + Math.PI * 0.5;
  b.vx = Math.cos(b.angle) * b.orbitAngularSpeed * radius;
  b.vy = Math.sin(b.angle) * b.orbitAngularSpeed * radius;
}

export function flyOrbit(world: EngineWorldState, b: PlayerBullet, dt: number): void {
  if (isCarrierGone(b)) {
    launchOrbiter(world, b);
    return;
  }
  b.orbitAngle += b.orbitAngularSpeed * dt;
  placeOnCircle(world, b);
  if (b.mineTriggerRadius > 0 && b.age >= b.mineArmDelay) b.mineArmed = true;
}

/** Lets go of the circle and flies at the nearest enemy, or straight on when there is none. */
export function launchOrbiter(world: EngineWorldState, b: PlayerBullet): void {
  b.orbitDetached = true;
  b.orbitCarrier = null;
  const target = findNearestEnemy(world, b.x, b.y, -1);
  if (target) {
    b.angle = Math.atan2(target.y - b.y, target.x - b.x);
    if (b.hitEnemyIds.includes(target.id)) b.damage = Math.max(1, Math.round(b.damage * ORBIT_REPEAT_POWER));
  }
  b.speed = b.baseSpeed;
  b.vx = Math.cos(b.angle) * b.speed;
  b.vy = Math.sin(b.angle) * b.speed;
  b.originX = b.x;
  b.originY = b.y;
  b.lastHitEnemyId = -1;
  b.hitEnemyIds.length = 0;
  if (b.orbitFlightSec > 0) b.lifetime = b.age + b.orbitFlightSec;
  if (b.boomerangTurnsLeft > 0) startBoomerang(b);
}
