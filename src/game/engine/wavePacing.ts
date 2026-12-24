import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import type { EnemyUnit, WaveSpawnEntry } from '../engineState';

export interface WavePacingStageHint {
  isEndlessDark?: boolean;
  actNumber?: number;
  stageIndex?: number;
}

/**
 * Counts currently alive standard wave combat enemies (excludes bosses, minibosses,
 * Treasure Barons, and fragile swarm-formation units like void_mite / void_locust).
 */
export function countAliveRegularWaveEnemies(enemies: readonly EnemyUnit[]): number {
  let count = 0;
  for (let i = 0; i < enemies.length; i += 1) {
    const e = enemies[i];
    if (e.hp <= 0) continue;
    if (e.isMiniboss || e.kind === 'treasure_cat') continue;
    const handler = ENEMY_ARCHETYPES[e.kind];
    if (handler.isBoss || handler.isSwarmUnit) continue;
    count += 1;
  }
  return count;
}

/**
 * Cautious dynamic spawn-clock multiplier based on how many regular combat enemies
 * are currently alive in the arena.
 */
export function getDynamicSpawnRateMult(
  aliveRegularCount: number,
  nextEntry?: Pick<WaveSpawnEntry, 'kind' | 'isMiniboss' | 'swarmPackId' | 'swarmRibbonIndex'>
): number {
  if (!nextEntry) return 1;
  if (nextEntry.isMiniboss) return 1;
  const handler = ENEMY_ARCHETYPES[nextEntry.kind];
  if (handler.isBoss) return 1;
  if (nextEntry.swarmPackId !== undefined && (nextEntry.swarmRibbonIndex ?? 0) > 0) {
    return 1;
  }

  if (aliveRegularCount <= 5) return 1;
  if (aliveRegularCount === 6) return 0.85;
  if (aliveRegularCount === 7) return 0.72;
  if (aliveRegularCount === 8) return 0.56;
  if (aliveRegularCount === 9) return 0.42;
  if (aliveRegularCount === 10) return 0.3;
  return 0.22;
}

/**
 * Regular wave-mob shot cooldown multiplier applied after a non-boss, non-miniboss
 * enemy fires a full volley (fireCooldown >= 0.45s). Keeps bosses, minibosses, and
 * tight intra-burst rhythms untouched.
 */
export function getWaveMobCadenceRelax(
  stage: WavePacingStageHint | null | undefined,
  hasActiveBounty: boolean
): number {
  const isEarlyAct1 =
    !hasActiveBounty &&
    !stage?.isEndlessDark &&
    stage?.actNumber === 1 &&
    (stage?.stageIndex ?? 4) <= 2;

  if (isEarlyAct1) return 1.32;
  if (stage?.isEndlessDark) return 1.28;
  return 1.27;
}
