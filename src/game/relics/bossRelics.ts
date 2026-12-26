/**
 * The nine boss relics in combat (docs/RELIC_RULES.md, rule 4).
 *
 * Their damage is worth so many seconds of the barrel's estimated fire, so a relic won in Act 1
 * still matters in Act 3. All of it is secondary damage (ORD-R12): no crits, Charge or triggers.
 */
import type { EngineRuntime } from '../engine/runtime';
import {
  ENEMY_BULLET_CAP,
  spawnBlastRing,
  spawnFireZone,
  spawnFloatingText,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import { dealEnemyDamage } from '../ordnance/enemyDamage';
import type { CastNode } from '../types';

export const BALL_RADIUS = 44;
const BALL_SPEED = 430;
const BALL_LIFE_SEC = 2.6;
const BALL_FIRE_SEC = 0.8;
const BALL_REST_SEC = 4;

const ANTE_PER_STACK = 0.1;

const WEB_RADIUS = 120;
const WEB_SEC = 3;
const WEB_PACE = 0.5;
const WEB_DAMAGE_MULT = 1.15;

const POOL_RADIUS = 62;
const POOL_SEC = 3;
const POOL_FIRE_SHARE = 0.2;
const BOSS_POOL_EVERY_SEC = 5;

export const BELL_EVERY_SEC = 10;
const BELL_FIRE_SEC = 0.5;
const BELL_GRAZE_RADIUS = 64;
const BELL_GRAZE_PACE = 3;

const VAULT_SCRIP_PER_PERCENT = 8;
const VAULT_MAX_PERCENT = 20;

const ECHO_DELAYS_SEC = [0.3, 0.6];
const ECHO_REST_SEC = 4;

export const LANTERN_SEC = 2;
const LANTERN_REST_SEC = 3;
export const LANTERN_RADIUS = 170;
const LANTERN_FIRE_SEC = 1.2;

const PRISM_RADIUS = 130;
const PRISM_FIRE_SEC = 0.8;
const PRISM_REST_SEC = 2.5;

export interface YarnBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  hitIds: Set<number>;
}

export interface BossRelicState {
  /** Scrip in the pouch when the fight began. */
  scrip: number;
  balls: YarnBall[];
  ballRest: number;
  echoRest: number;
  ante: number;
  /** Which wave and boss phase the current bet is on. */
  anteRound: string;
  anteHits: number;
  /** A hit was taken in this round, so it cannot be won. */
  anteSpoiled: boolean;
  bellLeft: number;
  poolLeft: number;
  lastVolley: readonly CastNode[];
  lantern: { x: number; y: number; left: number } | null;
  lanternRest: number;
  /** True while an enemy is thinking about the lantern instead of the plane. */
  isLuring: boolean;
}

export function createBossRelicState(scrip = 0): BossRelicState {
  return {
    scrip,
    balls: [],
    ballRest: 0,
    echoRest: 0,
    ante: 0,
    anteRound: '',
    anteHits: 0,
    anteSpoiled: false,
    bellLeft: BELL_EVERY_SEC,
    poolLeft: BOSS_POOL_EVERY_SEC,
    lastVolley: [],
    lantern: null,
    lanternRest: 0,
    isLuring: false,
  };
}

const isBoss = (e: EnemyUnit): boolean => e.kind.startsWith('boss_');
const isAlive = (e: EnemyUnit): boolean => e.hp > 0 && !e.pendingRemoval;

function secondsOfFire(w: EngineWorldState, seconds: number): number {
  return Math.max(12, Math.round((w.castPlan?.estimatedDps ?? 0) * seconds));
}

function hurt(rt: EngineRuntime, e: EnemyUnit, damage: number): void {
  dealEnemyDamage(rt.world, e, damage, undefined, 0, 'secondary', false, 1);
  e.hitFlash = Math.max(e.hitFlash, 0.1);
  if (e.hp <= 0) rt.onEnemyDeath(e);
}

function hurtWithin(rt: EngineRuntime, x: number, y: number, radius: number, damage: number): void {
  for (const e of rt.world.enemies) {
    if (isAlive(e) && Math.hypot(e.x - x, e.y - y) <= radius + e.radius) hurt(rt, e, damage);
  }
}

export function getVaultKeyPercent(scrip: number): number {
  return Math.min(VAULT_MAX_PERCENT, Math.floor(scrip / VAULT_SCRIP_PER_PERCENT));
}

/** Everything boss relics add to a hit, whatever dealt it. */
export function getBossRelicDamageMult(w: EngineWorldState, enemy: EnemyUnit): number {
  const state = w.bossRelics;
  let mult = 1 + state.ante * ANTE_PER_STACK;
  if ((enemy.webbedTimer ?? 0) > 0) mult *= WEB_DAMAGE_MULT;
  if (w.ownedRelicIds.has('vault_key')) {
    mult *= 1 + getVaultKeyPercent(state.scrip + w.scripCollectedInEncounter) / 100;
  }
  return mult;
}

export function getWebPace(enemy: EnemyUnit): number {
  return (enemy.webbedTimer ?? 0) > 0 ? WEB_PACE : 1;
}

/** Relics that act at the moment a Barrel-Roll starts. */
export function onBossRelicRoll(w: EngineWorldState): void {
  const state = w.bossRelics;
  const p = w.player;
  if (w.ownedRelicIds.has('yarn_ball_cannon') && state.ballRest <= 0) {
    state.ballRest = BALL_REST_SEC;
    state.balls.push({
      x: p.x,
      y: p.y,
      vx: Math.cos(p.aimAngle) * BALL_SPEED,
      vy: Math.sin(p.aimAngle) * BALL_SPEED,
      age: 0,
      hitIds: new Set(),
    });
  }
  if (w.ownedRelicIds.has('phase_echo') && w.enemies.length > 0 && state.echoRest <= 0) {
    state.echoRest = ECHO_REST_SEC;
    const repeats = ECHO_DELAYS_SEC.flatMap((delay) =>
      state.lastVolley.map((node) => ({ delay, node }))
    );
    for (const { delay, node } of repeats) {
      w.delayedMythicCasts.push({
        delay,
        node,
        spreadScale: 1,
        damageScale: 1,
        suppressTriggers: false,
        isGhost: true,
        singleShotOnly: false,
        originOffsetX: 0,
        originOffsetY: 0,
        fixedOrigin: true,
        fixedX: p.x,
        fixedY: p.y,
        fixedAngle: p.aimAngle,
      });
    }
    spawnBlastRing(w, p.x, p.y, 36, '#A78BFA', true);
  }
  if (w.ownedRelicIds.has('angler_lantern') && !state.lantern && state.lanternRest <= 0) {
    state.lantern = { x: p.x, y: p.y, left: LANTERN_SEC };
  }
}

export function onBossRelicKill(w: EngineWorldState, enemy: EnemyUnit): void {
  if (w.ownedRelicIds.has('crucible_heart')) leavePool(w, enemy);
}

function leavePool(w: EngineWorldState, enemy: EnemyUnit): void {
  const dps = secondsOfFire(w, POOL_FIRE_SHARE);
  spawnFireZone(w, enemy.x, enemy.y, POOL_RADIUS, dps, POOL_SEC, false);
}

function tickBalls(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const { balls } = w.bossRelics;
  const { minX, maxX, minY, maxY } = w.arenaBounds;
  for (let i = balls.length - 1; i >= 0; i -= 1) {
    const ball = balls[i];
    ball.age += dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    for (const e of w.enemies) {
      if (!isAlive(e) || ball.hitIds.has(e.id)) continue;
      if (Math.hypot(e.x - ball.x, e.y - ball.y) > BALL_RADIUS + e.radius) continue;
      ball.hitIds.add(e.id);
      hurt(rt, e, secondsOfFire(w, BALL_FIRE_SEC));
    }
    const gone =
      ball.x < minX - BALL_RADIUS ||
      ball.x > maxX + BALL_RADIUS ||
      ball.y < minY - BALL_RADIUS ||
      ball.y > maxY + BALL_RADIUS;
    if (gone || ball.age >= BALL_LIFE_SEC) balls.splice(i, 1);
  }
}

/** A bet is won when the wave or boss phase changes with no hit taken since the last change. */
function tickAnte(w: EngineWorldState): void {
  const state = w.bossRelics;
  const phase = w.enemies.reduce((max, e) => (isBoss(e) ? Math.max(max, e.phase) : max), 1);
  const round = `${w.wave}:${phase}`;
  const p = w.player;
  const wasHit = w.stageHitsTaken > state.anteHits;
  if (wasHit && state.ante > 0) {
    state.ante = 0;
    spawnFloatingText(w, p.x, p.y - 42, 'ANTE LOST', '#F87171', 1);
  }
  if (round !== state.anteRound) {
    const won = state.anteRound !== '' && w.stageHitsTaken === state.anteHits && !state.anteSpoiled;
    if (won) {
      state.ante += 1;
      const percent = Math.round(state.ante * ANTE_PER_STACK * 100);
      spawnFloatingText(w, p.x, p.y - 42, `ANTE UP! +${percent}%`, '#FDE68A', 1);
    }
    state.anteRound = round;
    state.anteSpoiled = false;
  } else if (wasHit) {
    state.anteSpoiled = true;
  }
  state.anteHits = w.stageHitsTaken;
}

function tickWebs(w: EngineWorldState, dt: number): void {
  const p = w.player;
  const isRolling = p.dashTimer > 0 && w.ownedRelicIds.has('silk_spinneret');
  for (const e of w.enemies) {
    if ((e.webbedTimer ?? 0) > 0) e.webbedTimer = Math.max(0, (e.webbedTimer ?? 0) - dt);
    if (isRolling && isAlive(e) && Math.hypot(e.x - p.x, e.y - p.y) <= WEB_RADIUS + e.radius) {
      e.webbedTimer = WEB_SEC;
    }
  }
}

function isGrazing(w: EngineWorldState): boolean {
  const { x, y } = w.player;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = w.enemyBullets[i];
    if (b.active && Math.hypot(b.x - x, b.y - y) <= BELL_GRAZE_RADIUS) return true;
  }
  return false;
}

function tickBell(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  if (w.enemies.length === 0) return;
  const state = w.bossRelics;
  state.bellLeft -= dt * (isGrazing(w) ? BELL_GRAZE_PACE : 1);
  if (state.bellLeft > 0) return;
  state.bellLeft = BELL_EVERY_SEC;
  spawnBlastRing(w, w.player.x, w.player.y, 420, '#FDE68A', true);
  spawnFloatingText(w, w.player.x, w.player.y - 42, 'TOLL!', '#FDE68A', 1);
  for (const e of w.enemies) {
    if (isAlive(e)) hurt(rt, e, secondsOfFire(w, BELL_FIRE_SEC));
  }
}

function tickCrucible(w: EngineWorldState, dt: number): void {
  const boss = w.enemies.find((e) => isBoss(e) && isAlive(e));
  if (!boss) return;
  const state = w.bossRelics;
  state.poolLeft -= dt;
  if (state.poolLeft > 0) return;
  state.poolLeft = BOSS_POOL_EVERY_SEC;
  leavePool(w, boss);
}

function tickLantern(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const state = w.bossRelics;
  state.lanternRest = Math.max(0, state.lanternRest - dt);
  const { lantern } = state;
  if (!lantern) return;
  lantern.left -= dt;
  if (lantern.left > 0) return;
  state.lantern = null;
  state.lanternRest = LANTERN_REST_SEC;
  spawnBlastRing(w, lantern.x, lantern.y, LANTERN_RADIUS, '#5EEAD4', true);
  hurtWithin(rt, lantern.x, lantern.y, LANTERN_RADIUS, secondsOfFire(w, LANTERN_FIRE_SEC));
}

function countElements(e: EnemyUnit): number {
  const burning = e.igniteTimer > 0;
  const corroded = (e.corrodedStacks ?? 0) > 0 && (e.corrodedTimer ?? 0) > 0;
  const cold = (e.rimeTimer ?? 0) > 0 || (e.frozenTimer ?? 0) > 0 || (e.frostboundTimer ?? 0) > 0;
  const charged = (e.chargeStacks ?? 0) > 0 && (e.chargeTimer ?? 0) > 0;
  return [burning, corroded, cold, charged].filter(Boolean).length;
}

function tickPrism(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  for (const e of w.enemies) {
    if ((e.prismRest ?? 0) > 0) {
      e.prismRest = Math.max(0, (e.prismRest ?? 0) - dt);
      continue;
    }
    if (!isAlive(e) || countElements(e) < 2) continue;
    e.prismRest = PRISM_REST_SEC;
    spawnBlastRing(w, e.x, e.y, PRISM_RADIUS, '#FFFBEB', true);
    spawnFloatingText(w, e.x, e.y - e.radius - 14, 'NOON!', '#FEF9C3', 0.8);
    hurtWithin(rt, e.x, e.y, PRISM_RADIUS, secondsOfFire(w, PRISM_FIRE_SEC));
  }
}

export function tickBossRelics(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  if (w.bossIntroHoldTimer > 0) return;
  const owned = w.ownedRelicIds;
  const state = w.bossRelics;
  state.ballRest = Math.max(0, state.ballRest - dt);
  state.echoRest = Math.max(0, state.echoRest - dt);
  tickBalls(rt, dt);
  if (owned.has('ante_up')) tickAnte(w);
  if (owned.has('silk_spinneret')) tickWebs(w, dt);
  if (owned.has('cracked_bell')) tickBell(rt, dt);
  if (owned.has('crucible_heart')) tickCrucible(w, dt);
  tickLantern(rt, dt);
  if (owned.has('noon_prism')) tickPrism(rt, dt);
}

/**
 * Runs one enemy's turn as if the plane were where the lantern hangs. Its aim and dives go there,
 * and a blow that lands there hits nobody. Bullets already in the air are left alone (ORD-R2).
 */
export function thinkAboutLantern<T>(w: EngineWorldState, enemy: EnemyUnit, turn: () => T): T {
  const { lantern } = w.bossRelics;
  if (!lantern || isBoss(enemy)) return turn();
  const p = w.player;
  const { x, y } = p;
  const { x: lureX, y: lureY } = lantern;
  p.x = lureX;
  p.y = lureY;
  w.bossRelics.isLuring = true;
  try {
    return turn();
  } finally {
    // Anything that pushed the plane still pushes it.
    p.x = x + (p.x - lureX);
    p.y = y + (p.y - lureY);
    w.bossRelics.isLuring = false;
  }
}
