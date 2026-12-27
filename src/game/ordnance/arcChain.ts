/**
 * Chain lightning: jumps from an enemy that was just hit, or arcs back into it when it is alone.
 */
import {
  EnemyUnit,
  EngineWorldState,
  PlayerBullet,
  spawnArcBolt,
  spawnBlastRing,
  spawnExplosionParticles,
} from '../engineState';
import type { ProjectileArchetype } from '../types';
import { dealEnemyDamage } from './enemyDamage';

export interface ArcChainSource {
  chainJumps: number;
  chainRange: number;
  chainFalloff: number;
  loneBonusMult: number;
  sourceArchetype: ProjectileArchetype;
  depth: number;
  overcharged: boolean;
}

export function arcChainOf(b: PlayerBullet): ArcChainSource {
  return {
    chainJumps: b.chainJumps,
    chainRange: b.chainRange,
    chainFalloff: b.chainFalloff,
    loneBonusMult: b.loneBonusMult,
    sourceArchetype: b.sourceArchetype,
    depth: b.depth,
    overcharged: b.overchargeLevel > 0,
  };
}

function jumpArcChain(
  world: EngineWorldState,
  b: ArcChainSource,
  primary: EnemyUnit,
  baseHitDmg: number,
  onEnemyDeath: (e: EnemyUnit) => void
): number {
  const visited = new Set<number>([primary.id]);
  let fromX = primary.x;
  let fromY = primary.y;
  let currentDmg = baseHitDmg;
  const range2 = b.chainRange * b.chainRange;
  let jumpsDone = 0;

  for (let j = 0; j < b.chainJumps; j += 1) {
    let best: EnemyUnit | null = null;
    let bestD2 = range2;
    for (let i = 0; i < world.enemies.length; i += 1) {
      const cand = world.enemies[i];
      if (cand.hp <= 0 || visited.has(cand.id)) continue;
      const dx = cand.x - fromX;
      const dy = cand.y - fromY;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = cand;
      }
    }
    if (!best) break;

    visited.add(best.id);
    currentDmg = Math.max(2, Math.round(currentDmg * b.chainFalloff));
    const sunderAmp = best.sunderTimer > 0 ? 1 + best.sunderBonus : 1;
    dealEnemyDamage(
      world,
      best,
      Math.max(2, Math.round(currentDmg * sunderAmp)),
      b.sourceArchetype,
      b.depth,
      'secondary',
      true
    );
    best.hitFlash = 0.08;
    spawnArcBolt(world, fromX, fromY, best.x, best.y, b.overcharged);
    spawnExplosionParticles(world, best.x, best.y, '#38BDF8', 4);

    fromX = best.x;
    fromY = best.y;
    jumpsDone += 1;

    if (best.hp <= 0) {
      onEnemyDeath(best);
    }
  }

  return jumpsDone;
}

/** The jumps are secondary damage (ORD-R12). Call it once per shot or blast, not once per enemy hit. */
export function fireArcChain(
  world: EngineWorldState,
  src: ArcChainSource,
  e: EnemyUnit,
  hitDamage: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (src.chainJumps <= 0 || src.chainRange <= 0) return;
  if (jumpArcChain(world, src, e, hitDamage, onEnemyDeath) > 0) return;
  if (src.loneBonusMult > 0 && e.hp > 0) {
    const overload = Math.max(1, Math.round(hitDamage * src.loneBonusMult));
    dealEnemyDamage(world, e, overload, src.sourceArchetype, src.depth, 'secondary', false);
  }
  // Visible lone-target lightning crackle (2 crisp arcs + ring + sparks) so point-blank
  // On-Hit -> Arc Spark procs read unmistakably even without a second enemy in chainRange.
  const baseAngle = Math.random() * Math.PI * 2;
  const span = Math.max(38, e.radius + 26);
  for (let k = 0; k < 2; k += 1) {
    const a1 = baseAngle + k * (Math.PI * 0.52);
    const a2 = a1 + Math.PI * (0.78 + Math.random() * 0.44);
    spawnArcBolt(
      world,
      e.x + Math.cos(a1) * (span * 0.55),
      e.y + Math.sin(a1) * (span * 0.55),
      e.x + Math.cos(a2) * span,
      e.y + Math.sin(a2) * span,
      src.overcharged
    );
  }
  spawnBlastRing(
    world,
    e.x,
    e.y,
    Math.max(26, e.radius + 16),
    src.overcharged ? '#6EE7B7' : '#38BDF8',
    true
  );
  spawnExplosionParticles(world, e.x, e.y, '#7DD3FC', 8);
}
