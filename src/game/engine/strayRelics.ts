/** Ascension 2, "Loose Parts": every ace has picked up a relic and does not know how to use it. */
import { getScaledEnemyAttack } from '../enemies/scaling';
import { spawnEnemyBullet, type EnemyUnit, type EngineWorldState } from '../engineState';

const SHIELD_SEC = 4;
const BURST_SHOTS = 10;

export function giveStrayRelic(w: EngineWorldState, enemy: EnemyUnit): void {
  const enc = w.activeEncounter;
  if ((enc?.ascension ?? 0) < 2 || !(enemy.isElite || enemy.isMiniboss) || enemy.kind.startsWith('boss_')) return;
  enemy.strayRelic = enemy.id % 2 === 0 ? 'shield' : 'burst';
  if (enemy.strayRelic === 'shield') {
    const ward = Math.max(enemy.spawnWardTimer ?? 0, SHIELD_SEC);
    enemy.spawnWardTimer = ward;
    enemy.spawnWardMax = Math.max(enemy.spawnWardMax ?? 0, ward);
  }
}

/** The burst is slow and even, so there is always room between two shots. */
export function burstStrayRelic(w: EngineWorldState, enemy: EnemyUnit): void {
  if (enemy.strayRelic !== 'burst') return;
  const attack = getScaledEnemyAttack('regular_shot', enemy.level);
  for (let i = 0; i < BURST_SHOTS; i += 1) {
    const angle = ((i + 0.5) / BURST_SHOTS) * Math.PI * 2;
    spawnEnemyBullet(w, enemy.x, enemy.y, angle, 150, 7.6, 'pyro_ring_orb', attack, 5, undefined, undefined, false, enemy.kind);
  }
}
