/** Oracle Birman's Procession: columns of light that strike the sky in a repeating beat of three. */
import { soundEngine } from '../audio';
import type { EngineWorldState, EnemyUnit, ProcessionHazard } from '../engineState';
import { getScaledEnemyAttack } from '../enemies/scaling';
import type { DamagePlayerFn } from './hazardsSystem';

const COLUMNS = 10;
/** Every third column strikes together. */
const BEATS = 3;
const WARN_SEC = 0.9;
const STRIKES = 6;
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
    columnCount: COLUMNS,
    age: 0,
    warnSec: WARN_SEC,
    strikeCount: STRIKES,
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

/** Left edges and width of the columns that go in strike number `n`. */
export function getStrikeColumns(world: EngineWorldState, h: ProcessionHazard, n: number): { xs: number[]; width: number } {
  const ab = world.arenaBounds;
  const width = (ab.maxX - ab.minX) / h.columnCount;
  const xs: number[] = [];
  for (let c = n % BEATS; c < h.columnCount; c += BEATS) xs.push(ab.minX + c * width);
  return { xs, width };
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
    if (n >= 0 && n < h.strikeCount && -getStrikeIn(h, n) <= h.strikeSec) {
      if (n >= h.strikesHeard) {
        h.strikesHeard = n + 1;
        soundEngine.playHaloMineChime();
      }
      const { xs, width } = getStrikeColumns(world, h, n);
      if (h.lastHitStrike !== n && p.invulnTimer <= 0 && xs.some((x) => p.x >= x && p.x < x + width)) {
        h.lastHitStrike = n;
        damagePlayer(h.damage, h.accuracy, false, false, h.sourceLabel);
      }
    }
    return getStrikeIn(h, h.strikeCount - 1) > -h.strikeSec;
  });
  if (world.processions.length === 0) world.processionCooldown = REST_SEC;
}
