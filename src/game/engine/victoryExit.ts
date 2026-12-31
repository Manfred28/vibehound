/**
 * Leaving a won fight: the last coins fly in, then the plane climbs out over the top of
 * the arena, and only then does the encounter end.
 */
import { soundEngine } from '../audio';
import {
  clearEnemyBulletsNear,
  type EngineWorldState,
  updateFloatingTexts,
  updateParticles,
  updateTransientFx,
  updateWorldClouds,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import { updateFireZonesAndStatus, updatePlayerBullets } from '../ordnanceCombat';
import { tickDyingUnits } from '../unitAnimations';
import { emitHudSnapshot } from './hudSnapshot';
import { updateLoot } from './lootSystem';
import type { EngineRuntime } from './runtime';
import { buildRunStats } from './stageFlow';
import { tickWingmate } from './wingmate';

/** Quiet moment to read "Skies clear" and sweep up loot. Bosses already have a loot window. */
export const VICTORY_BEAT_SEC = 0.8;
export const FLY_OUT_SEC = 1.1;
const EXIT_TO_Y = -110;
/** How far the plane dips back before it surges forward. */
const WIND_UP = 1.1;

export function beginVictoryExit(rt: EngineRuntime, beatSec: number): void {
  const w = rt.world;
  if (w.victoryEmittedForBoss) return;
  w.victoryEmittedForBoss = true;
  w.victoryExitSec = beatSec + FLY_OUT_SEC;
  w.victoryExitFromY = null;
  w.waveBannerText = 'SKIES CLEAR';
  w.waveBannerTimer = w.victoryExitSec;
  clearEnemyBulletsNear(w, WORLD_W * 0.5, WORLD_H * 0.5, 4000);
}

/** Raiders still up when the fight is won turn tail for the nearest side. */
function scatterStragglers(w: EngineWorldState, dt: number): void {
  for (const e of w.enemies) {
    const away = e.x < WORLD_W * 0.5 ? -1 : 1;
    e.vx += (away * 760 - e.vx) * Math.min(1, dt * 3);
    e.x += e.vx * dt;
  }
}

/** Returns true while the plane is leaving and the rest of the simulation must stay still. */
export function tickVictoryExit(rt: EngineRuntime, dt: number): boolean {
  const w = rt.world;
  if (w.victoryExitSec <= 0) return false;
  const p = w.player;

  w.totalTime += dt;
  w.victoryExitSec = Math.max(0, w.victoryExitSec - dt);
  w.shakeMagnitude = Math.max(0, w.shakeMagnitude - dt * 18);
  rt.input.consumeDashPressed();

  p.propAngle += dt * 42;
  p.scarfPhase += dt * 11;
  p.dashTimer = 0;
  p.dashRecoveryTimer = 0;
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.recoilTimer = 0;
  const ease = Math.min(1, dt * 7);
  p.bank -= p.bank * ease;
  const turn = Math.atan2(Math.sin(-Math.PI / 2 - p.aimAngle), Math.cos(-Math.PI / 2 - p.aimAngle));
  p.aimAngle += turn * ease;
  p.vx -= p.vx * ease;
  p.x += p.vx * dt;

  if (w.victoryExitSec > FLY_OUT_SEC) {
    p.vy -= p.vy * ease;
    p.y += p.vy * dt;
    const ab = w.arenaBounds;
    p.y = Math.max(ab.minY + 22, Math.min(ab.maxY - 22, p.y));
  } else {
    if (w.victoryExitFromY === null) {
      w.victoryExitFromY = p.y;
      soundEngine.playBarrelRoll();
    }
    const t = 1 - w.victoryExitSec / FLY_OUT_SEC;
    const eased = t * t * ((WIND_UP + 1) * t - WIND_UP);
    const y = w.victoryExitFromY + (EXIT_TO_Y - w.victoryExitFromY) * eased;
    p.vy = dt > 0 ? (y - p.y) / dt : 0;
    p.y = y;
  }
  p.x = Math.max(w.arenaBounds.minX + 22, Math.min(w.arenaBounds.maxX - 22, p.x));

  scatterStragglers(w, dt);
  tickWingmate(rt, null, dt);
  updateWorldClouds(w, dt);
  updatePlayerBullets(w, dt, rt.onEnemyDeath);
  updateFireZonesAndStatus(w, dt, rt.onEnemyDeath);
  updateLoot(rt, dt);
  updateParticles(w, dt);
  updateFloatingTexts(w, dt);
  updateTransientFx(w, dt);
  tickDyingUnits(w, dt);

  w.hudEmitAccum += dt;
  if (w.hudEmitAccum >= 0.065) {
    w.hudEmitAccum = 0;
    emitHudSnapshot(rt);
  }

  if (w.victoryExitSec <= 0) {
    rt.running = false;
    rt.callbacks.onVictoryReady(buildRunStats(w, 'clear'));
  }
  return true;
}
