/**
 * Enemy Death Handler — Relic On-Kill Hooks, Pickups, and Boss Clear Triggers.
 */
import { soundEngine } from '../audio';
import {
  clearEnemyBulletsNear,
  dropRecallCoinsForOwner,
  spawnBlastRing,
  spawnDyingUnitFx,
  spawnExplosionParticles,
  spawnFloatingText,
  WORLD_H,
  WORLD_W,
  type EnemyUnit,
  type EngineActBossKind,
} from '../engineState';
import { getEnemyHandler } from '../enemyRegistry';
import { onBossRelicKill } from '../relics/bossRelics';
import { onRelicEnemyKilled } from '../relics/relicHooks';
import { cleanupCardTableAttacksForOwner } from './hazardsSystem';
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
  const isMiniboss = Boolean(enemy.isMiniboss && !isBoss);
  spawnDyingUnitFx(w, enemy);
  spawnExplosionParticles(
    w,
    enemy.x,
    enemy.y,
    isBoss || isMiniboss ? '#FBBF24' : enemy.isElite ? '#F43F5E' : '#FB923C',
    isBoss ? 22 : isMiniboss ? 16 : enemy.isElite ? 12 : 7
  );
  if (isBoss || isMiniboss || enemy.isElite) {
    spawnBlastRing(w, enemy.x, enemy.y, isBoss ? 140 : isMiniboss ? 104 : 74, '#FBBF24', true);
    w.shakeMagnitude = Math.max(w.shakeMagnitude, isBoss ? 14 : isMiniboss ? 11 : 6);
  }
  soundEngine.playExplosion(isBoss || isMiniboss || enemy.isElite);

  if (isMiniboss) {
    w.hitstopTimer = Math.max(w.hitstopTimer, 0.055);
    clearEnemyBulletsNear(w, enemy.x, enemy.y, 440);
    spawnFloatingText(
      w,
      enemy.x,
      enemy.y - 24,
      `${(enemy.minibossName ?? 'ACE').toUpperCase()} DOWN!`,
      '#34D399',
      1.35
    );
  }

  if (enemy.kind === 'treasure_cat') {
    getEnemyHandler(enemy.kind).onDeath?.(enemy, rt.enemyBehaviorCtx);
  }
  dropRecallCoinsForOwner(w, enemy.id);
  cleanupCardTableAttacksForOwner(w, enemy.id);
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
    w.bossLowestHpPct = 0;
    clearEnemyBulletsNear(w, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    w.bossLootWindowSec = 1.2;
    w.pendingDefeatedBossKind = enemy.kind as EngineActBossKind;
  }
}
