/**
 * Enemy AI Tick, Spatial Hash Rebuild, and Squad Fire-Token Budget (docs/ENEMY_RULES.md).
 */
import { CHILL_MODE_RULES } from '../ascension';
import { getMaxConcurrentMobFireTokens } from '../enemies/scaling';
import { updateBossAimAxis, updateBossCloseQuarters } from '../enemies/shared';
import { getEnemyHandler } from '../enemyRegistry';
import {
  distToPlayerHitbox,
  rebuildEnemySpatialGrid,
  type EnemyUnit,
} from '../engineState';
import { getWebPace, thinkAboutLantern } from '../relics/bossRelics';
import { isPerforming, tickTricks } from '../tricks/tricks';
import { getAcePhasePaceMult, updateAceMiniboss } from './aceMiniboss';
import { tickFinalVerse } from './finalVerse';
import { getBossPace, getFrontSpeed, holdsOwnFire } from './flightSky';
import { isEclipseBurning } from './nyxHazards';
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

/** Counts down every per-enemy timer that behaviour handlers, damage and rendering only read or set. */
function decayEnemyTimers(e: EnemyUnit, dt: number): void {
  if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
  if (e.armorBrokenTimer > 0) e.armorBrokenTimer = Math.max(0, e.armorBrokenTimer - dt);
  if (e.recoilTimer) e.recoilTimer = Math.max(0, e.recoilTimer - dt);
  if (e.spawnAnimTimer) e.spawnAnimTimer = Math.max(0, e.spawnAnimTimer - dt);
  if (e.phaseShiftTimer) e.phaseShiftTimer = Math.max(0, e.phaseShiftTimer - dt);
  if (e.invulnTimer) e.invulnTimer = Math.max(0, e.invulnTimer - dt);
  if (e.spawnWardTimer) e.spawnWardTimer = Math.max(0, e.spawnWardTimer - dt);
  if (e.staggerTimer) e.staggerTimer = Math.max(0, e.staggerTimer - dt);
}

/** Chill slows a regular enemy's movement and attacks by 8% per stack (max 5). */
function getChillSlowMult(e: EnemyUnit): number {
  if ((e.rimeTimer ?? 0) <= 0) return 1;
  return Math.pow(0.92, Math.min(5, e.rimeStacks ?? 0));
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
  tickTricks(rt, dt, !suppressFiring && w.moonEclipses.length === 0);

  for (let i = 0; i < w.enemies.length; i += 1) {
    const e = w.enemies[i];
    if (e.hp <= 0 || e.pendingRemoval) continue;

    decayEnemyTimers(e, dt);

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

    // Behaviour clock: drives patrol paths and attack rhythm, slowed by Chill and paused while frozen
    const behaviorDt = isBoss
      ? dt * getBossPace(w)
      : dt *
        (getFrontSpeed(w, e) ?? getChillSlowMult(e) * getWebPace(e) * (w.activeEncounter?.flight?.enemyPace ?? 1)) *
        getAcePhasePaceMult(e);
    e.stateTimer += behaviorDt;

    let canFire = !suppressFiring && !holdsOwnFire(w, e) && (isBoss || !isEclipseBurning(w));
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

    // Top-anchored bosses track the player's bearing and punish hugging or parking above them.
    // Rook roams and steers his own axis in his handler.
    if (isBoss && !e.isMiniboss && e.kind !== 'boss_rook') {
      updateBossAimAxis(e, w, dt);
      if (!e.phaseSetpieceActive && (e.invulnTimer ?? 0) <= 0) {
        updateBossCloseQuarters(e, w, dt, canFire);
      }
    }

    const prevFireCooldown = e.fireCooldown;
    const prevAceSpecialCooldown = e.aceSpecialCooldown;
    w.activeEnemyUpdateKind = e.kind;
    w.activeEnemyUpdateId = e.id;
    const handler = getEnemyHandler(e.kind);
    const outcome = isPerforming(w, e)
      ? 'keep'
      : thinkAboutLantern(w, e, () => {
          const angleToPlayer = Math.atan2(p.y - e.y, p.x - e.x);
          return handler.update(e, rt.enemyBehaviorCtx, behaviorDt, angleToPlayer, canFire);
        });
    w.activeEnemyUpdateKind = null;
    w.activeEnemyUpdateId = null;
    if (isBoss) tickFinalVerse(w, e, dt, canFire);
    if (e.isMiniboss && !isBoss) {
      thinkAboutLantern(w, e, () =>
        updateAceMiniboss(rt, e, behaviorDt, Math.atan2(p.y - e.y, p.x - e.x), canFire)
      );
    }
    if (w.activeEncounter?.chillMode && !isBoss) {
      if (e.fireCooldown > prevFireCooldown) {
        e.fireCooldown *= CHILL_MODE_RULES.enemyFireCooldownMult;
      }
      if (
        e.aceSpecialCooldown !== undefined &&
        (prevAceSpecialCooldown === undefined || e.aceSpecialCooldown > prevAceSpecialCooldown)
      ) {
        e.aceSpecialCooldown *= CHILL_MODE_RULES.enemyFireCooldownMult;
      }
    }
    if (outcome === 'remove') {
      e.pendingRemoval = true;
      continue;
    }

    // Contact collision with player hitbox (Rook never rams while repositioning)
    if (!e.rook?.intangible && handler.dealsBodyCollisionDamage && e.hp > 0 && !e.pendingRemoval) {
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
