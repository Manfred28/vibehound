/** Oracle Birman's Procession: columns of light that strike the sky in a repeating beat of three. */
import { soundEngine } from '../audio';
import type { EngineWorldState, EnemyUnit, ProcessionHazard } from '../engineState';
import { getScaledEnemyAttack } from '../enemies/scaling';
import type { DamagePlayerFn } from './hazardsSystem';

const COLUMNS = 10;
const ROWS = 6;
/** Every third column, or row, strikes together. */
const GROUPS = 3;
const WARN_SEC = 0.9;
type Strike = ProcessionHazard['strikes'][number];
const columns = (...groups: number[]): Strike[] => groups.map((group) => ({ axis: 'column', group }));
/** Left to right, twice. */
const REGULAR = columns(0, 1, 2, 0, 1, 2);
/** Turns back halfway. */
const ELITE = columns(0, 1, 2, 1, 0, 2);
/** Columns and rows by turns, never both at once. */
const ACE = [0, 1, 2].flatMap((group): Strike[] => [{ axis: 'column', group }, { axis: 'row', group }]);
const BEAT_SEC = 0.7;
const STRIKE_SEC = 0.12;
const REST_SEC = 3;

export function canStartProcession(world: EngineWorldState): boolean {
  return world.processions.length === 0 && world.processionCooldown <= 0 && world.moonEclipses.length === 0;
}

export function startProcession(world: EngineWorldState, e: EnemyUnit): void {
  const atk = getScaledEnemyAttack('regular_shot', e.level, e.isElite || Boolean(e.isMiniboss));
  world.processions.push({
    ownerEnemyId: e.id,
    ownerKind: e.kind,
    age: 0,
    warnSec: WARN_SEC,
    strikes: e.isMiniboss ? ACE : e.isElite ? ELITE : REGULAR,
    beatSec: BEAT_SEC,
    strikeSec: STRIKE_SEC,
    damage: atk.damage,
    accuracy: atk.accuracy,
    lastHitStrike: -1,
    strikesHeard: 0,
    sourceLabel: `${e.kind}.procession`,
  });
}

/** Seconds until strike number `n`, negative once it has begun. */
export function getStrikeIn(h: ProcessionHazard, n: number): number {
  return h.warnSec + n * h.beatSec - h.age;
}

/** The strips of sky that strike number `n` covers. */
export function getStrikeStrips(world: EngineWorldState, h: ProcessionHazard, n: number): { x: number; y: number; w: number; h: number }[] {
  const { minX, maxX, minY, maxY } = world.arenaBounds;
  const { axis, group } = h.strikes[n];
  const count = axis === 'column' ? COLUMNS : ROWS;
  const size = (axis === 'column' ? maxX - minX : maxY - minY) / count;
  const strips = [];
  for (let i = group; i < count; i += GROUPS) {
    strips.push(
      axis === 'column'
        ? { x: minX + i * size, y: minY, w: size, h: maxY - minY }
        : { x: minX, y: minY + i * size, w: maxX - minX, h: size }
    );
  }
  return strips;
}

export function updateProcessions(world: EngineWorldState, dt: number, damagePlayer: DamagePlayerFn): void {
  if (world.processions.length === 0) {
    world.processionCooldown = Math.max(0, world.processionCooldown - dt);
    return;
  }
  const p = world.player;
  world.processions = world.processions.filter((h) => {
    if (!world.enemies.some((e) => e.id === h.ownerEnemyId && e.hp > 0 && !e.pendingRemoval)) return false;
    h.age += dt;
    const n = Math.floor((h.age - h.warnSec) / h.beatSec);
    if (n >= 0 && n < h.strikes.length && -getStrikeIn(h, n) <= h.strikeSec) {
      if (n >= h.strikesHeard) {
        h.strikesHeard = n + 1;
        soundEngine.playHaloMineChime();
      }
      const hit = getStrikeStrips(world, h, n).some((r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h);
      if (hit && h.lastHitStrike !== n && p.invulnTimer <= 0) {
        h.lastHitStrike = n;
        damagePlayer(h.damage, h.accuracy, false, false, h.sourceLabel);
      }
    }
    return getStrikeIn(h, h.strikes.length - 1) > -h.strikeSec;
  });
  if (world.processions.length === 0) world.processionCooldown = REST_SEC;
}
