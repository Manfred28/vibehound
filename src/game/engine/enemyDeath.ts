/**
 * Enemy Death Handler — Relic On-Kill Hooks, Pickups, and Boss Clear Triggers.
 */
import { soundEngine } from '../audio';
import {
  clearEnemyBulletsNear,
  spawnBlastRing,
  spawnExplosionParticles,
  WORLD_H,
  WORLD_W,
  type EnemyUnit,
  type EngineActBossKind,
} from '../engineState';
import { getEnemyHandler } from '../enemyRegistry';
import { onBossRelicKill } from '../relics/bossRelics';
import { onRelicEnemyKilled } from '../relics/relicHooks';
import { noteFlightKill } from './flightSky';
import { spawnDropForEnemyDeath } from './lootSystem';
import type { EngineRuntime } from './runtime';
import { burstStrayRelic } from './strayRelics';

export function handleEnemyDeath(rt: EngineRuntime, enemy: EnemyUnit): void {
  if (enemy.pendingRemoval) return;
  enemy.pendingRemoval = true;

  const w = rt.world;
  w.kills += 1;
  w.score += enemy.scoreValue;

  const isBoss = enemy.kind.startsWith('boss_');
  spawnExplosionParticles(
    w,
    enemy.x,
    enemy.y,
    isBoss ? '#FBBF24' : enemy.isElite ? '#F43F5E' : '#FB923C',
    isBoss ? 36 : enemy.isElite ? 20 : 12
  );
  if (isBoss || enemy.isElite) {
    spawnBlastRing(w, enemy.x, enemy.y, isBoss ? 140 : 74, '#FBBF24', true);
    w.shakeMagnitude = Math.max(w.shakeMagnitude, isBoss ? 14 : 6);
  }
  soundEngine.playExplosion(isBoss || enemy.isElite);

  if (enemy.kind === 'treasure_cat') {
    getEnemyHandler(enemy.kind).onDeath?.(enemy, rt.enemyBehaviorCtx);
  }
  noteFlightKill(w);
  burstStrayRelic(w, enemy);
  onRelicEnemyKilled(w, enemy);
  onBossRelicKill(w, enemy);
  spawnDropForEnemyDeath(rt, enemy);

  // Release any squad fire token held by this enemy
  for (let i = w.squadFireTokens.length - 1; i >= 0; i -= 1) {
    if (w.squadFireTokens[i].enemyId === enemy.id) {
      w.squadFireTokens.splice(i, 1);
    }
  }

  if (isBoss) {
    w.bossFinishedByBounce = w.lastHitBounced;
    w.bossesDefeated += 1;
    clearEnemyBulletsNear(w, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    w.bossLootWindowSec = 1.6;
    rt.callbacks.onBossDefeated?.({ bossKind: enemy.kind as EngineActBossKind });
  }
}
