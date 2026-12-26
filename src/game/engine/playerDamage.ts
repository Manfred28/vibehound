/**
 * Flat Hull & Start-of-Fight Shield Damage Resolution (docs/FLIGHT_RULES.md).
 *
 * - Barrel-Roll i-frames completely negate bullets
 * - 0.55s post-hit invulnerability prevents frame-1 multi-pellet deletion
 * - Ascension 3+ adds flat damage to every enemy hit
 * - Flight logs may scale every hit (`FlightRules.damageMult`)
 * - Flat Damage Reduction (Gilded Plating) reduces hit damage cleanly
 * - Emergency Chute triggers once per fight below 25% Hull
 * - Safe Return (Crew Ledger) turns one killing blow per run into 10 Hull left
 */
import { soundEngine } from '../audio';
import {
  clearEnemyBulletsNear,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
} from '../engineState';
import { getAscensionDamageBonus } from '../ascension';
import { isPlayerDashInvulnerable } from '../flight/barrelRoll';
import { POST_HIT_INVULN_SEC } from '../flight/defense';
import { noteFlightHullHit } from './flightSky';
import type { EngineRuntime } from './runtime';
import { buildRunStats } from './stageFlow';

export const SAFE_RETURN_HULL = 10;

export function damagePlayer(
  rt: EngineRuntime,
  rawDamage: number,
  _accuracy = 100,
  isHeavy = false,
  _isBoss = false,
  sourceTag = 'enemy'
): void {
  const w = rt.world;
  const p = w.player;
  if (!rt.running || p.hp <= 0 || w.victoryExitSec > 0) return;

  // Barrel-Roll i-frames or post-hit invulnerability
  if (isPlayerDashInvulnerable(w) || p.invulnTimer > 0) {
    return;
  }

  const ascensionBonus = getAscensionDamageBonus(w.activeEncounter?.ascension ?? 0);
  const reduced = Math.max(
    1,
    Math.round(rawDamage * (w.activeEncounter?.flight?.damageMult ?? 1)) +
      ascensionBonus - w.defenseProfile.flatDamageReduction
  );

  w.stageHitsTaken += 1;
  noteFlightHullHit(w);
  w.stageDamageTakenRaw += reduced;
  w.stageLastDamageSource = sourceTag;
  w.stageDamageTakenBySource[sourceTag] =
    (w.stageDamageTakenBySource[sourceTag] ?? 0) + reduced;

  let remaining = reduced;
  if (p.shield > 0) {
    const absorbed = Math.min(p.shield, remaining);
    p.shield -= absorbed;
    remaining -= absorbed;
    w.stageDamageTakenShield += absorbed;
    p.shieldFlash = 0.25;
  }

  const saved = w.safeReturnReady && remaining >= p.hp;
  if (saved) {
    w.safeReturnReady = false;
    w.safeReturnUsed = true;
    remaining = Math.max(0, p.hp - SAFE_RETURN_HULL);
    p.hp = Math.max(p.hp, SAFE_RETURN_HULL);
    spawnBlastRing(w, p.x, p.y, 180, '#FDE68A', true);
    spawnFloatingText(w, p.x, p.y - 38, 'SAFE RETURN', '#FDE68A', 1.2);
  }

  if (remaining > 0) {
    p.hp = Math.max(0, p.hp - remaining);
    w.stageDamageTakenHull += remaining;
    w.metrics.hullDamageTaken += remaining;
    const hullPct = (p.hp / Math.max(1, p.maxHp)) * 100;
    w.stageMinHullPct = Math.min(w.stageMinHullPct, hullPct);
    p.hitFlash = 0.28;
    w.shakeMagnitude = Math.max(w.shakeMagnitude, isHeavy ? 11 : 7);
    w.hitstopTimer = isHeavy ? 0.045 : 0.025;
    spawnFloatingText(w, p.x, p.y - 22, `-${remaining}`, '#F87171', 1.15);
    soundEngine.playPlayerHit();
  } else {
    spawnFloatingText(w, p.x, p.y - 22, `SHIELD -${reduced}`, '#7DD3FC', 0.95);
  }

  // Post-hit invulnerability so overlapping bullets never frame-1 delete the player
  p.invulnTimer = saved ? 0.9 : POST_HIT_INVULN_SEC;

  // Emergency Chute relic: once per fight below 25% Hull, pop +30 Shield & clear local shells
  if (
    p.hp > 0 &&
    !p.emergencyChuteUsed &&
    w.ownedRelicIds.has('emergency_chute') &&
    p.hp / Math.max(1, p.maxHp) <= 0.25
  ) {
    p.emergencyChuteUsed = true;
    p.shield += 30;
    p.maxShield = Math.max(p.maxShield, p.shield);
    p.invulnTimer = Math.max(p.invulnTimer, 0.85);
    clearEnemyBulletsNear(w, p.x, p.y, 260);
    spawnBlastRing(w, p.x, p.y, 180, '#F43F5E', true);
    spawnFloatingText(w, p.x, p.y - 38, 'EMERGENCY CHUTE!', '#F43F5E', 1.1);
  }

  if (p.hp <= 0) downPlayer(rt);
}

/** Ends the fight as a loss. */
export function downPlayer(rt: EngineRuntime): void {
  const w = rt.world;
  rt.running = false;
  spawnExplosionParticles(w, w.player.x, w.player.y, '#EF4444', 28);
  soundEngine.playExplosion(true);
  rt.callbacks.onGameOver(buildRunStats(w, 'death'));
}
