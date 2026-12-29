/**
 * Flak Canister: one shell carries every pellet of the cast to the target and bursts next to it. The
 * shell itself hits nothing. The pellets are the gun's real shots: they crit, carry elements and
 * modifiers and set off links (not secondary damage, ORD-R12).
 */
import { soundEngine } from '../audio';
import {
  type EngineWorldState,
  MAX_SPAWNS_PER_FRAME,
  PLAYER_BULLET_CAP,
  type PlayerBullet,
  spawnBlastRing,
  spawnExplosionParticles,
} from '../engineState';
import type { CastNode } from '../types';
import { startBoomerang } from './boomerangFlight';
import { acquirePlayerBullet } from './bulletPool';

/** The shell bursts here at the latest. By distance, because shots speed up in flight. */
export const SHELL_RANGE_PX = 400;
/** How far the pellets fly on from the burst. */
const PELLET_RANGE_PX = 100;
/** The shell bursts this close to the edge of an enemy. */
const TRIP_PX = 36;
const SHELL_RADIUS = 8;
const PELLET_RADIUS = 5;
/** The pellets fan out this much wider than the gun's own spread. */
const CONE_PER_SPREAD = 2.7;
const MIN_CONE_RAD = 0.3;
const MAX_CONE_RAD = 1.4;

/** Orbiting pellets circle loose: a shell could not both circle and burst. */
export function firesFlakShell(node: CastNode): boolean {
  return node.projectileType === 'flak' && !node.orbits;
}

export function isFlakShell(b: PlayerBullet): boolean {
  return b.flakPellets > 0;
}

export function loadFlakShell(b: PlayerBullet, node: CastNode, pellets: number, spreadRad: number): void {
  b.flakPellets = pellets;
  b.flakConeRad =
    node.pattern === 'ring'
      ? Math.PI * 2
      : Math.max(MIN_CONE_RAD, Math.min(MAX_CONE_RAD, spreadRad * CONE_PER_SPREAD));
  b.radius = SHELL_RADIUS;
}

/** Bursts the shell next to an enemy or at the end of its range. Returns true when it did. */
export function tryFlakBurst(world: EngineWorldState, b: PlayerBullet): boolean {
  let nearest: { x: number; y: number } | null = null;
  let nearestGap = TRIP_PX;
  for (const e of world.enemies) {
    if (e.hp <= 0 || e.id === b.lastHitEnemyId) continue;
    const gap = Math.hypot(e.x - b.x, e.y - b.y) - e.radius;
    if (gap > nearestGap) continue;
    nearestGap = gap;
    nearest = e;
  }
  if (!nearest) {
    if (b.flownPx < SHELL_RANGE_PX) return false;
    burstFlakShell(world, b);
    return true;
  }
  burstFlakShell(world, b, Math.atan2(nearest.y - b.y, nearest.x - b.x));
  return true;
}

export function burstFlakShell(
  world: EngineWorldState,
  shell: PlayerBullet,
  angle = shell.angle
): void {
  const room = Math.min(
    MAX_SPAWNS_PER_FRAME - world.spawnsThisFrame,
    PLAYER_BULLET_CAP - world.activePlayerBulletCount
  );
  const count = Math.max(1, Math.min(shell.flakPellets, room));
  // A full sky holds fewer pellets, so each hits harder.
  const damageScale = shell.flakPellets / count;
  const isRing = shell.flakConeRad >= Math.PI * 2;

  for (let i = 0; i < count; i += 1) {
    const slot = acquirePlayerBullet(world);
    if (!slot) break;
    world.spawnsThisFrame += 1;
    const offset = isRing
      ? (i / count) * shell.flakConeRad
      : count > 1
        ? (i / (count - 1) - 0.5) * shell.flakConeRad
        : 0;
    const pelletAngle = angle + offset;
    Object.assign(slot, shell, {
      serial: slot.serial,
      hitEnemyIds: [...shell.hitEnemyIds],
      rehitCooldownIds: [...shell.rehitCooldownIds],
      rehitCooldownUntil: [...shell.rehitCooldownUntil],
      flakPellets: 0,
      flakConeRad: 0,
      radius: PELLET_RADIUS,
      damage: shell.damage * damageScale,
      baseDamage: shell.baseDamage * damageScale,
      angle: pelletAngle,
      launchAngle: pelletAngle,
      speed: shell.baseSpeed,
      vx: Math.cos(pelletAngle) * shell.baseSpeed,
      vy: Math.sin(pelletAngle) * shell.baseSpeed,
      age: 0,
      lifetime: PELLET_RANGE_PX / shell.baseSpeed,
      vfxSeed: Math.random() * 100,
    });
    if (slot.boomerangTurnsLeft > 0) {
      startBoomerang(slot);
      // Its first leg starts at the burst. Later ones start at the plane, as far as a shell flies.
      slot.boomerangThrowPx = SHELL_RANGE_PX;
    }
  }
  spawnBlastRing(world, shell.x, shell.y, 30, '#F5B041', true, 'flak', undefined, shell.visualPower);
  spawnExplosionParticles(world, shell.x, shell.y, '#FBBF24', 9);
  soundEngine.playAirburstPop();
}
