/** The attacks of Nyx's own cats: the Chartreux's eclipse and the Tuxedo's delayed cuts. */
import { soundEngine } from '../audio';
import type { EngineWorldState, FencingCutHazard, MoonEclipseHazard } from '../engineState';
import { segmentHitsPlayerHitbox } from '../engineState';
import type { DamagePlayerFn } from './hazardsSystem';

/** The band turns this fast at most, and never faster than this at the player. */
const ECLIPSE_MAX_TURN = 0.2;
const ECLIPSE_MAX_DRIFT = 120;
/** Regular cats hold new attacks from this long before the first flare. */
const ECLIPSE_HUSH_SEC = 0.5;
const ECLIPSE_GAP_SEC = 1.5;

function ownerLives(world: EngineWorldState, id: number): boolean {
  return world.enemies.some((e) => e.id === id && e.hp > 0 && !e.pendingRemoval);
}

export function getEclipseEnd(h: MoonEclipseHazard): number {
  return h.riseSec + (h.flareCount - 1) * h.flareGapSec + h.burnSec;
}

/** Turning speed of the band, in radians per second, for a player this far from the cat. */
export function getEclipseTurnRate(h: MoonEclipseHazard, playerDist: number): number {
  return h.turnDir * Math.min(ECLIPSE_MAX_TURN, ECLIPSE_MAX_DRIFT / Math.max(1, playerDist));
}

export function isInEclipseShade(
  h: Pick<MoonEclipseHazard, 'x' | 'y' | 'halfWidth'>,
  angle: number,
  x: number,
  y: number
): boolean {
  const dx = x - h.x;
  const dy = y - h.y;
  const along = dx * Math.cos(angle) + dy * Math.sin(angle);
  const across = dy * Math.cos(angle) - dx * Math.sin(angle);
  return along >= 0 && Math.abs(across) <= h.halfWidth;
}

/** True from just before the first flare to the end of the last: no regular cat starts an attack. */
export function isEclipseBurning(world: EngineWorldState): boolean {
  return world.moonEclipses.some((h) => h.age >= h.riseSec - ECLIPSE_HUSH_SEC);
}

export function updateMoonEclipses(world: EngineWorldState, dt: number, damagePlayer: DamagePlayerFn): void {
  if (world.moonEclipses.length === 0) {
    world.eclipseCooldown = Math.max(0, world.eclipseCooldown - dt);
    return;
  }
  const p = world.player;
  world.moonEclipses = world.moonEclipses.filter((h) => {
    if (!ownerLives(world, h.ownerEnemyId)) return false;
    h.age += dt;
    const sinceFirst = h.age - h.riseSec;
    if (sinceFirst < 0) return true;

    h.angle += getEclipseTurnRate(h, Math.hypot(p.x - h.x, p.y - h.y)) * dt;
    const flare = Math.floor(sinceFirst / h.flareGapSec);
    if (flare < h.flareCount && sinceFirst - flare * h.flareGapSec <= h.burnSec) {
      if (flare >= h.flaresHeard) {
        h.flaresHeard = flare + 1;
        soundEngine.playShot('beam');
      }
      if (!h.hasHitPlayer && p.invulnTimer <= 0 && !isInEclipseShade(h, h.angle, p.x, p.y)) {
        h.hasHitPlayer = true;
        damagePlayer(h.damage, h.accuracy, false, false, h.sourceLabel);
      }
    }
    return h.age < getEclipseEnd(h);
  });
  if (world.moonEclipses.length === 0) world.eclipseCooldown = ECLIPSE_GAP_SEC;
}

/** Seconds until the cut opens. */
export function getCutFuse(h: FencingCutHazard): number {
  return h.dashLeft + h.holdSec - h.age;
}

export function updateFencingCuts(world: EngineWorldState, dt: number, damagePlayer: DamagePlayerFn): void {
  if (world.fencingCuts.length === 0) return;
  const p = world.player;
  world.fencingCuts = world.fencingCuts.filter((h) => {
    if (!ownerLives(world, h.ownerEnemyId)) return false;
    if (h.dashLeft > 0) return true;
    h.age += dt;
    if (h.age < h.holdSec) return true;
    if (!h.burstSoundPlayed) {
      h.burstSoundPlayed = true;
      soundEngine.playCleaverSlash();
    }
    if (!h.hasHitPlayer && p.invulnTimer <= 0 && segmentHitsPlayerHitbox(p, h.x1, h.y1, h.x2, h.y2, h.halfWidth)) {
      h.hasHitPlayer = true;
      damagePlayer(h.damage, h.accuracy, false, false, h.sourceLabel);
    }
    return h.age < h.holdSec + h.burstSec;
  });
}
