/** The Act 3 halo that opens wide around the player and closes in (Oracle Birman, Preceptor Aurelia and Solarius). */
import type { EngineWorldState } from '../world/worldTypes';
import type { EnemyUnit } from '../world/enemyTypes';

interface ImplodingHaloSpec {
  startRadius: number;
  /** Pixels per second it closes by. */
  speed: number;
  telegraphSec: number;
  /** Half the width of the notch, in degrees. */
  gapHalfDeg?: number;
  damage: number;
  accuracy: number;
  isBoss: boolean;
}

export function spawnImplodingHalo(world: EngineWorldState, e: EnemyUnit, spec: ImplodingHaloSpec): void {
  const { player, arenaBounds: ab } = world;
  const x = Math.max(ab.minX + 120, Math.min(ab.maxX - 120, player.x + player.vx * 0.28));
  const y = Math.max(ab.minY + 110, Math.min(ab.maxY - 110, player.y + player.vy * 0.28));
  // The notch opens toward the arena center, so it never funnels the player into a wall.
  const towardCenter = Math.atan2((ab.minY + ab.maxY) * 0.5 - y, (ab.minX + ab.maxX) * 0.5 - x);
  world.haloMines.push({
    ownerEnemyId: e.id,
    ownerKind: e.kind,
    x,
    y,
    currentRadius: spec.startRadius,
    maxRadius: spec.startRadius,
    minRadius: 18,
    direction: 'implode',
    visualStyle: 'halo',
    expandSpeed: spec.speed,
    ringThickness: 12,
    gapAngle: towardCenter + e.orbitDir * 0.72,
    gapHalfAngle: ((spec.gapHalfDeg ?? 28) * Math.PI) / 180,
    age: 0,
    telegraphSec: spec.telegraphSec,
    damage: spec.damage,
    accuracy: spec.accuracy,
    isBoss: spec.isBoss,
  });
}
