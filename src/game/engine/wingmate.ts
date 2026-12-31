/**
 * Young Nyx, flying beside Buster in his last flight (docs/CHALLENGE_RULES.md, C8). She shoots what
 * the player shoots at, cannot be hit, and turns for home when the wind starts. Nothing here runs
 * unless the encounter's `flight` rules carry a `wingmate`.
 */
import { spawnParticle, WORLD_H, WORLD_W, type EnemyUnit, type EngineWorldState } from '../engineState';
import { dealEnemyDamage } from '../ordnance/enemyDamage';
import type { EngineRuntime } from './runtime';

export interface Wingmate {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  /** Which wing she holds: she crosses over when the arena edge leaves her no room. */
  side: 1 | -1;
  fireTimer: number;
  recoil: number;
  /** Seconds until she turns for home. Null while she stays for the whole fight. */
  staysSec: number | null;
  gone: boolean;
  tracers: WingmateTracer[];
}

export interface WingmateTracer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const BESIDE = 84;
const BEHIND = 30;
const EDGE_ROOM = 34;
const CLOUD_ROOM = 40;
const RANGE = 620;
/** How far off the player's aim an enemy can be and still count as the player's target. */
const AIM_CONE = 0.6;
const RELOAD_SEC = 0.5;
export const WINGMATE_DAMAGE = 9;
const TRACER_SPEED = 780;
const HOME_ACCEL = 620;

/** She comes up from below and slides into place. */
export function createWingmate(rules: { leavesAfterSec?: number }): Wingmate {
  return {
    x: WORLD_W * 0.5 + BESIDE,
    y: WORLD_H + 60,
    vx: 0,
    vy: 0,
    aimAngle: -Math.PI / 2,
    side: 1,
    fireTimer: RELOAD_SEC,
    recoil: 0,
    staysSec: rules.leavesAfterSec ?? null,
    gone: false,
    tracers: [],
  };
}

const turnTo = (from: number, to: number, share: number): number =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/** The enemy closest to the line the player is aiming along. */
export function findSharedTarget(w: EngineWorldState): EnemyUnit | null {
  const p = w.player;
  let best: EnemyUnit | null = null;
  let bestScore = Infinity;
  for (const e of w.enemies) {
    if (e.hp <= 0 || e.pendingRemoval) continue;
    const dist = Math.hypot(e.x - p.x, e.y - p.y);
    if (dist > RANGE) continue;
    const angle = Math.atan2(e.y - p.y, e.x - p.x) - p.aimAngle;
    const off = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
    if (off > AIM_CONE) continue;
    const score = off * 400 + dist * 0.25;
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

function holdFormation(w: EngineWorldState, mate: Wingmate, cloudEdge: number | null, dt: number): void {
  const p = w.player;
  const { minX, maxX, minY, maxY } = w.arenaBounds;
  if (p.x + mate.side * BESIDE > maxX - EDGE_ROOM) mate.side = -1;
  else if (p.x + mate.side * BESIDE < minX + EDGE_ROOM) mate.side = 1;
  const isLeaving = w.victoryExitSec > 0;
  const top = isLeaving ? -Infinity : Math.max(minY + EDGE_ROOM, (cloudEdge ?? -Infinity) + CLOUD_ROOM);
  const goalX = p.x + mate.side * BESIDE;
  const goalY = Math.max(top, Math.min(maxY - EDGE_ROOM, p.y + BEHIND));
  const ease = 1 - Math.exp(-dt * 6);
  const nextX = mate.x + (goalX - mate.x) * ease;
  const nextY = mate.y + (goalY - mate.y) * ease;
  if (dt > 0) {
    mate.vx = (nextX - mate.x) / dt;
    mate.vy = (nextY - mate.y) / dt;
  }
  mate.x = nextX;
  mate.y = nextY;
}

/** Off over the nearer side, below the cloud, nose first. */
function flyHome(w: EngineWorldState, mate: Wingmate, dt: number): void {
  const { minX, maxX } = w.arenaBounds;
  mate.vx += mate.side * HOME_ACCEL * dt;
  mate.vy += (-40 - mate.vy) * Math.min(1, dt * 3);
  mate.x += mate.vx * dt;
  mate.y += mate.vy * dt;
  mate.aimAngle = turnTo(mate.aimAngle, Math.atan2(mate.vy, mate.vx), Math.min(1, dt * 6));
  if (mate.x < minX - 90 || mate.x > maxX + 90) mate.gone = true;
}

function tickTracers(rt: EngineRuntime, mate: Wingmate, dt: number): void {
  const w = rt.world;
  for (const t of mate.tracers) {
    t.life -= dt;
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    const hit = w.enemies.find(
      (e) => e.hp > 0 && !e.pendingRemoval && Math.hypot(e.x - t.x, e.y - t.y) < e.radius + 8
    );
    if (!hit) continue;
    t.life = 0;
    dealEnemyDamage(w, hit, WINGMATE_DAMAGE, undefined, 0, 'secondary');
    hit.hitFlash = Math.max(hit.hitFlash, 0.08);
    spawnParticle(w, t.x, t.y, -t.vx * 0.12, -t.vy * 0.12, 2.4, 0.18, '#D8B4FE', 0.9, 'spark');
    if (hit.hp <= 0) rt.onEnemyDeath(hit);
  }
  mate.tracers = mate.tracers.filter((t) => t.life > 0);
}

function shoot(w: EngineWorldState, mate: Wingmate, dt: number): void {
  mate.fireTimer = Math.max(0, mate.fireTimer - dt);
  const target = findSharedTarget(w);
  const facing = target ? Math.atan2(target.y - mate.y, target.x - mate.x) : w.player.aimAngle;
  mate.aimAngle = turnTo(mate.aimAngle, facing, Math.min(1, dt * 14));
  if (!target || mate.fireTimer > 0) return;
  mate.fireTimer = RELOAD_SEC;
  mate.recoil = 0.11;
  const flight = Math.hypot(target.x - mate.x, target.y - mate.y) / TRACER_SPEED;
  const angle = Math.atan2(
    target.y + target.vy * flight - mate.y,
    target.x + target.vx * flight - mate.x
  );
  mate.tracers.push({
    x: mate.x + Math.cos(angle) * 22,
    y: mate.y + Math.sin(angle) * 22,
    vx: Math.cos(angle) * TRACER_SPEED,
    vy: Math.sin(angle) * TRACER_SPEED,
    life: RANGE / TRACER_SPEED,
  });
}

export function tickWingmate(rt: EngineRuntime, cloudEdge: number | null, dt: number): void {
  const w = rt.world;
  const mate = w.flightSky?.wingmate;
  if (!mate || mate.gone) return;
  mate.recoil = Math.max(0, mate.recoil - dt);
  tickTracers(rt, mate, dt);
  if (mate.staysSec !== null) {
    mate.staysSec = Math.max(0, mate.staysSec - dt);
    if (mate.staysSec === 0) {
      flyHome(w, mate, dt);
      return;
    }
  }
  holdFormation(w, mate, cloudEdge, dt);
  if (w.victoryExitSec > 0) mate.aimAngle = turnTo(mate.aimAngle, w.player.aimAngle, Math.min(1, dt * 7));
  else shoot(w, mate, dt);
}
