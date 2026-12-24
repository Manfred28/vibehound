/**
 * Enemy AI Tick, Spatial Hash Rebuild, and Squad Fire-Token Budget (docs/ENEMY_RULES.md).
 */
import { getMaxConcurrentMobFireTokens } from '../enemies/scaling';
import { getEnemyHandler } from '../enemyRegistry';
import {
  distToPlayerHitbox,
  rebuildEnemySpatialGrid,
  type EnemyUnit,
} from '../engineState';
import type { EngineRuntime } from './runtime';

function pruneExpiredFireTokens(rt: EngineRuntime): void {
  const w = rt.world;
  for (let i = w.squadFireTokens.length - 1; i >= 0; i -= 1) {
    if (w.squadFireTokens[i].expiresAt <= w.totalTime) {
      w.squadFireTokens.splice(i, 1);
    }
  }
}

function canRegularEnemyAcquireFireToken(rt: EngineRuntime, enemy: EnemyUnit): boolean {
  const w = rt.world;
  if (enemy.kind.startsWith('boss_') || enemy.isElite || enemy.isMiniboss) {
    return true;
  }
  const existing = w.squadFireTokens.find((t) => t.enemyId === enemy.id);
  if (existing) return true;
  const maxTokens = getMaxConcurrentMobFireTokens(w.activeEncounter?.act ?? 1);
  if (w.squadFireTokens.length >= maxTokens) return false;
  w.squadFireTokens.push({
    enemyId: enemy.id,
    expiresAt: w.totalTime + 1.15,
  });
  return true;
}

export function updateEnemies(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const p = w.player;
  pruneExpiredFireTokens(rt);

  if (w.mobTelegraphStaggerTimer > 0) {
    w.mobTelegraphStaggerTimer = Math.max(0, w.mobTelegraphStaggerTimer - dt);
  }
  if (w.doubleBossSpecialStaggerTimer > 0) {
    w.doubleBossSpecialStaggerTimer = Math.max(0, w.doubleBossSpecialStaggerTimer - dt);
  }

  rebuildEnemySpatialGrid(w);

  const suppressFiring = w.bossIntroHoldTimer > 0;

  for (let i = 0; i < w.enemies.length; i += 1) {
    const e = w.enemies[i];
    if (e.hp <= 0 || e.pendingRemoval) continue;

    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.armorBrokenTimer > 0) e.armorBrokenTimer = Math.max(0, e.armorBrokenTimer - dt);

    const isBoss = e.kind.startsWith('boss_');
    if (isBoss) {
      w.stageBossCombatElapsedSec += dt;
    } else {
      w.metrics.regularEnemySec += dt;
    }

    // Frozen non-boss enemies skip movement & firing
    if (!isBoss && (e.frozenTimer ?? 0) > 0) {
      w.metrics.regularFrozenSec += dt;
      continue;
    }

    const angleToPlayer = Math.atan2(p.y - e.y, p.x - e.x);
    let canFire = !suppressFiring;
    if (canFire && !isBoss && !e.isElite && !e.isMiniboss) {
      if (e.fireCooldown <= dt) {
        canFire = canRegularEnemyAcquireFireToken(rt, e);
        if (!canFire) {
          e.fireCooldown = 0.25;
        }
      }
    }

    if (suppressFiring && e.fireCooldown < 0.2) {
      e.fireCooldown = 0.2;
    }

    w.activeEnemyUpdateKind = e.kind;
    const handler = getEnemyHandler(e.kind);
    const outcome = handler.update(e, rt.enemyBehaviorCtx, dt, angleToPlayer, canFire);
    w.activeEnemyUpdateKind = null;
    if (outcome === 'remove') {
      e.pendingRemoval = true;
      continue;
    }

    // Contact collision with player hitbox
    if (handler.dealsBodyCollisionDamage && e.hp > 0 && !e.pendingRemoval) {
      const dist = distToPlayerHitbox(p, e.x, e.y);
      if (dist <= e.radius * 0.85) {
        w.metrics.contactHits += 1;
        rt.damagePlayer(12, 100, false, isBoss, `contact:${e.kind}`);
      }
    }
  }
}

export function compactEnemies(rt: EngineRuntime): void {
  const w = rt.world;
  let write = 0;
  for (let read = 0; read < w.enemies.length; read += 1) {
    const e = w.enemies[read];
    if (!e.pendingRemoval && e.hp > 0) {
      w.enemies[write++] = e;
    }
  }
  w.enemies.length = write;
}
