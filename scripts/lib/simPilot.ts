/**
 * Automated pilot for the headless engine (docs/VERIFICATION_RULES.md).
 *
 * 15 times a second it rolls out short keyboard paths (hold one direction, then another,
 * optionally opening with a Barrel-Roll), scores each against the threats it can see, and flies the
 * cheapest. It steers through the real key handlers, so speed, slows and i-frames are the engine's.
 * A 0.27 s reaction delay and a cap on tracked bullets keep it from dodging like a machine; neither
 * is calibrated against real players.
 */
import { getCloudEdge, getGunRate } from '../../src/game/engine/flightSky';
import { isInEclipseShade } from '../../src/game/engine/nyxHazards';
import { ENEMY_BULLET_CAP, WORLD_H, WORLD_W } from '../../src/game/world/constants';
import type { EnemyBullet } from '../../src/game/world/enemyBullets';
import type { EngineWorldState } from '../../src/game/world/worldTypes';
import { readThreats, type Threat } from './pilotThreats';

export interface PilotCommand {
  moveX: -1 | 0 | 1;
  moveY: -1 | 0 | 1;
  dash: boolean;
}

/** Engine frames between decisions, and the length of one rollout step. */
export const PILOT_DECISION_FRAMES = 4;

const STEP = PILOT_DECISION_FRAMES / 60;
/** Reaction time: a decision reaches the controls this many steps later (0.27 s). */
const REACTION_STEPS = 4;
/** Bullets tracked at once, most urgent first: about what a person can follow. */
const TRACKED_BULLETS = 4;
const STEPS = REACTION_STEPS + 12;
const FIRST_LEG = REACTION_STEPS + 4;
const HORIZON = STEP * STEPS;
const CRUISE_SPEED = 310;
/** Fuselage plus inner wing reach; slightly wider than the real hitbox on purpose. */
const HIT_PAD = 14;
const NEAR_PAD = 14;
const POST_HIT_INVULN = 0.55;

/** Distance the pilot likes to keep from the nearest enemy's hull. */
const GUN_RANGE = { min: 230, max: 400 };
/** Mines coast about 76px and go off within 68px, so from gun range they never reach anything. */
const MINE_RANGE = { min: 60, max: 130 };
const CLOSEST_RANGE = { min: 100, max: 140 };

/** A barrel that only lobs mines has to be flown close. Mines set off by another gun land on the target. */
function firingRange(w: EngineWorldState): { min: number; max: number } {
  const guns = w.castPlan?.blocks.flatMap((b) => b.rootNodes) ?? [];
  return guns.length > 0 && guns.every((g) => g.isMine) ? MINE_RANGE : GUN_RANGE;
}

const DIRS: ReadonlyArray<readonly [-1 | 0 | 1, -1 | 0 | 1]> = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

function angleGap(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2)) : 0;
  return Math.hypot(px - x1 - dx * t, py - y1 - dy * t);
}

/** Closest approach of two points moving linearly over one step, given relative start and end. */
function sweptDist(rx0: number, ry0: number, rx1: number, ry1: number): number {
  return distToSegment(0, 0, rx0, ry0, rx1, ry1);
}

function outsideSanctuary(t: Extract<Threat, { kind: 'outside' }>, x: number, y: number, time: number): boolean {
  const z = t.zone;
  const dx = x - z.x;
  const dy = y - z.y;
  const dist = Math.hypot(dx, dy);
  if (z.kind === 'ring') return dist > z.radius - 6;
  if (dist < z.innerExclusionRadius + 6) return true;
  const spun = z.sectorAngle + z.rotationSpeed * Math.max(0, time - t.from);
  return angleGap(Math.atan2(dy, dx), spun) > z.sectorHalfAngle - 0.06;
}

/** Where a flare burns, with a small margin, as a careful player would treat it. */
function burnsAt(t: Extract<Threat, { kind: 'shade' }>, inverted: boolean, x: number, y: number, time: number): boolean {
  const band = { x: t.x, y: t.y, twoSided: t.twoSided, halfWidth: t.hw + (inverted ? 10 : -10) };
  return isInEclipseShade(band, t.angle + t.turn * time, x, y) === inverted;
}

/** Whether a threat connects while flying (x0, y0) -> (x1, y1) during [t0, t1]. */
function connects(t: Threat, x0: number, y0: number, x1: number, y1: number, t0: number, t1: number): boolean {
  switch (t.kind) {
    case 'blast':
    case 'box': {
      if (t.at <= t0 || t.at > t1) return false;
      const f = (t.at - t0) / (t1 - t0);
      const dx = x0 + (x1 - x0) * f - t.x;
      const dy = y0 + (y1 - y0) * f - t.y;
      return t.kind === 'blast'
        ? Math.hypot(dx, dy) <= t.r + HIT_PAD
        : Math.abs(dx) <= t.hw + HIT_PAD && Math.abs(dy) <= t.hh + HIT_PAD;
    }
    case 'segment': {
      if (t.from > t1 || t.to < t0) return false;
      const travel = Math.max(0, t1 - t.from);
      const sx = (t.vx ?? 0) * travel;
      const sy = (t.vy ?? 0) * travel;
      return distToSegment(x1, y1, t.x1 + sx, t.y1 + sy, t.x2 + sx, t.y2 + sy) <= t.hw + HIT_PAD;
    }
    case 'wall': {
      if (t.from > t1 || t.to < t0) return false;
      const w0 = t.pos + t.speed * Math.max(0, t0 - t.from);
      const w1 = t.pos + t.speed * Math.max(0, t1 - t.from);
      const p0Axis = t.axis === 'horizontal' ? y0 : x0;
      const p1Axis = t.axis === 'horizontal' ? y1 : x1;
      const d0 = p0Axis - w0;
      const d1 = p1Axis - w1;
      const reach = t.halfThickness + HIT_PAD;
      if (d0 * d1 > 0 && Math.abs(d1) > reach && Math.abs(d0) > reach) return false;
      const pPerp = t.axis === 'horizontal' ? x1 : y1;
      return Math.abs(pPerp - t.gapCenter) > Math.max(8, t.gapHalfWidth - HIT_PAD * 0.5);
    }
    case 'sweep': {
      if (t.from > t1 || t.to < t0) return false;
      const span = Math.max(0.01, t.to - t.from);
      const f = Math.max(0, Math.min(1, (t1 - t.from) / span));
      const a = t.a0 + (t.a1 - t.a0) * f;
      return (
        distToSegment(x1, y1, t.x, t.y, t.x + Math.cos(a) * t.length, t.y + Math.sin(a) * t.length) <=
        t.hw + HIT_PAD
      );
    }
    case 'ring': {
      if (t.from > t1 || t.to < t0) return false;
      const r1 = t.r0 + t.speed * Math.max(0, t1 - t.from);
      const r0 = t.r0 + t.speed * Math.max(0, t0 - t.from);
      if (r0 > t.maxR || r0 < (t.minR ?? 0)) return false;
      const d0 = Math.hypot(x0 - t.x, y0 - t.y) - r0;
      const d1 = Math.hypot(x1 - t.x, y1 - t.y) - r1;
      const reach = t.half + HIT_PAD;
      if ((d0 * d1 > 0 && Math.abs(d1) > reach) || Math.hypot(x1 - t.x, y1 - t.y) <= t.safeR) return false;
      const ang = Math.atan2(y1 - t.y, x1 - t.x);
      return !t.gaps.some((g) => angleGap(ang, g + t.gapSpin * t1) <= t.gapHalf - 0.05);
    }
    case 'outside':
      return t.from <= t1 && t.to >= t0 && outsideSanctuary(t, x1, y1, t1);
    case 'shade':
      return t.flares.some((f) => f.at <= t1 && f.at + t.burn >= t0 && burnsAt(t, f.inverted, x1, y1, t1));
    case 'body':
      return (
        sweptDist(x0 - t.x - t.vx * t0, y0 - t.y - t.vy * t0, x1 - t.x - t.vx * t1, y1 - t.y - t.vy * t1) <=
        t.r + HIT_PAD
      );
    case 'slow':
    case 'pull':
      return false;
  }
}

/** Small cost for ending the rollout somewhere that is about to become dangerous. */
function lingeringCost(t: Threat, x: number, y: number): number {
  switch (t.kind) {
    case 'blast': {
      if (t.at <= HORIZON) return 0;
      const inside = t.r + HIT_PAD - Math.hypot(x - t.x, y - t.y);
      return inside > 0 ? 2 + (inside / t.r) * 5 : 0;
    }
    case 'box':
      return t.at > HORIZON && Math.abs(x - t.x) < t.hw + HIT_PAD && Math.abs(y - t.y) < t.hh + HIT_PAD ? 5 : 0;
    case 'segment': {
      if (t.vx || t.vy) {
        // Steer around a sweeping wire even if it arrives just past the rollout horizon.
        if (t.to <= HORIZON) return 0;
        const travel = Math.max(0, Math.min(t.to, HORIZON + 0.5) - t.from);
        const sx = (t.vx ?? 0) * travel;
        const sy = (t.vy ?? 0) * travel;
        const inside = t.hw + HIT_PAD + 18 - distToSegment(x, y, t.x1 + sx, t.y1 + sy, t.x2 + sx, t.y2 + sy);
        return inside > 0 ? 2 + (inside / (t.hw + HIT_PAD + 18)) * 5 : 0;
      }
      if (t.from <= HORIZON) return 0;
      const inside = t.hw + HIT_PAD - distToSegment(x, y, t.x1, t.y1, t.x2, t.y2);
      return inside > 0 ? 2 + (inside / (t.hw + HIT_PAD)) * 5 : 0;
    }
    case 'wall': {
      const pAxis = t.axis === 'horizontal' ? y : x;
      const pPerp = t.axis === 'horizontal' ? x : y;
      const wAtH = t.pos + t.speed * Math.max(0, HORIZON - t.from);
      if (t.speed > 0 ? wAtH > pAxis + 24 : wAtH < pAxis - 24) return 0;
      const miss = Math.abs(pPerp - t.gapCenter) - Math.max(12, t.gapHalfWidth - 22);
      return miss > 0 ? 3 + miss * 0.04 : 0;
    }
    case 'ring': {
      // Line up with the gap before the ring arrives.
      const dist = Math.hypot(x - t.x, y - t.y);
      const r = t.r0 + t.speed * Math.max(0, HORIZON - t.from);
      if (t.speed < 0 ? r < dist || r < (t.minR ?? 0) : r > dist || dist > t.maxR) return 0;
      const ang = Math.atan2(y - t.y, x - t.x);
      const miss = Math.min(...t.gaps.map((g) => angleGap(ang, g))) - t.gapHalf;
      return miss > 0 ? Math.min(4, 1 + miss * 2) : 0;
    }
    case 'outside': {
      if (!outsideSanctuary(t, x, y, HORIZON)) return 0;
      const z = t.zone;
      if (z.kind === 'ring') return 6 + (Math.hypot(x - z.x, y - z.y) - z.radius) * 0.03;
      return 6 + angleGap(Math.atan2(y - z.y, x - z.x), z.sectorAngle) * 5;
    }
    case 'shade': {
      // Head for the shade before the flares, and stay while any are left.
      const next = t.flares.find((f) => f.at + t.burn >= HORIZON);
      if (!next || !burnsAt(t, next.inverted, x, y, HORIZON)) return 0;
      const across = Math.abs((y - t.y) * Math.cos(t.angle) - (x - t.x) * Math.sin(t.angle));
      return 6 + Math.abs(across - t.hw) * 0.03;
    }
    default:
      return 0;
  }
}

/** How far one gravity well drags a plane at (x, y) during [t0, t1]. */
export function pullStep(
  t: Extract<Threat, { kind: 'pull' }>,
  x: number,
  y: number,
  t0: number,
  t1: number
): [number, number] {
  const time = Math.min(t1, t.to) - Math.max(t0, t.from);
  const dx = t.x - x;
  const dy = t.y - y;
  const dist = Math.hypot(dx, dy);
  if (time <= 0 || dist <= 10 || dist > t.r) return [0, 0];
  const step = (t.strength * (1 - (dist / t.r) * 0.55) * time) / dist;
  return [dx * step, dy * step];
}

interface RolloutState {
  /** Cost of this stretch only. */
  cost: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  safeUntil: number;
}

interface Leg {
  dir: number;
  dash: boolean;
}

/** Buster's Last Flight: how far the next falling part is. */
function partPull(w: EngineWorldState, x: number, y: number): number {
  const part = w.flightSky?.parts.find((f) => f.state === 'falling');
  return part ? Math.hypot(part.x - x, part.y + 12 - y) / 20 : 0;
}

/** Hold the Line: how far the ring is, until this wave's relay locks. After that only the cats matter. */
function ringPull(w: EngineWorldState, x: number, y: number): number {
  const hz = w.holdZone;
  if (!hz || hz.completed || (hz.lockedWave ?? 0) >= w.wave) return 0;
  const out = Math.hypot(hz.x - x, hz.y - y) - (hz.radius - 30);
  return out > 0 ? 3 + out / 60 : 0;
}

export class SimPilot {
  /** Predicted (x, y) for each nearby bullet at each step: index = bullet * (STEPS + 1) * 2. */
  private readonly path = new Float64Array(TRACKED_BULLETS * (STEPS + 1) * 2);
  private readonly reach = new Float64Array(TRACKED_BULLETS * (STEPS + 1));
  private readonly hurt = new Float64Array(TRACKED_BULLETS);
  private bulletCount = 0;
  private threats: Threat[] = [];
  private pulls: Extract<Threat, { kind: 'pull' }>[] = [];
  private last = 0;
  private damageSeen = 0;
  private dryDecisions = 0;
  /** Preferred firing range, tightened when shots stop landing. */
  private rangeMin = GUN_RANGE.min;
  private rangeMax = GUN_RANGE.max;
  /** Decisions already made but not yet flown, oldest first. */
  private readonly pending: Leg[] = Array.from({ length: REACTION_STEPS }, () => ({ dir: 0, dash: false }));

  decide(w: EngineWorldState): PilotCommand {
    const p = w.player;
    this.threats = readThreats(w);
    this.pulls = this.threats.filter((t) => t.kind === 'pull');
    this.readBullets(w);

    // Twin shots straddle a parked target at long range: after 4 s without a hit, close in over 4 s.
    this.dryDecisions = w.stageDamageDealt === this.damageSeen ? this.dryDecisions + 1 : 0;
    this.damageSeen = w.stageDamageDealt;
    const closing = Math.max(0, Math.min(1, (this.dryDecisions * STEP - 4) / 4));
    const range = firingRange(w);
    this.rangeMin = range.min + (Math.min(range.min, CLOSEST_RANGE.min) - range.min) * closing;
    this.rangeMax = range.max + (Math.min(range.max, CLOSEST_RANGE.max) - range.max) * closing;

    // Fly out the decisions already on their way to the controls; choices start after them.
    let start = { cost: 0, x: p.x, y: p.y, vx: p.vx, vy: p.vy, safeUntil: p.invulnTimer };
    this.pending.forEach((leg, s) => {
      start = this.rollout(w, leg.dir, leg.dash, s, s + 1, start, Infinity);
    });

    let best = Infinity;
    let bestDir = 0;
    let bestDash = false;

    const tryLeg = (first: number, dash: boolean): void => {
      let base = (dash ? 5 : 0) + (first === this.last ? 0 : 0.15);
      const leg = this.rollout(w, first, dash, REACTION_STEPS, FIRST_LEG, start, best - base);
      // Counted at the first leg too, or the pilot keeps putting the trip off.
      base += partPull(w, leg.x, leg.y) + ringPull(w, leg.x, leg.y);
      if (leg.cost + base >= best) return;
      for (let second = 0; second < DIRS.length; second += 1) {
        const limit = best - base - leg.cost;
        const end = this.rollout(w, second, false, FIRST_LEG, STEPS, leg, limit);
        const cost = base + leg.cost + end.cost;
        if (cost >= best) continue;
        const total = cost + this.positionCost(w, end.x, end.y);
        if (total < best) {
          best = total;
          bestDir = first;
          bestDash = dash;
        }
      }
    };

    for (let d = 0; d < DIRS.length; d += 1) tryLeg(d, false);
    // Only consider spending a roll when every plain path gets hit.
    // Dead Stick: a silent gun is worth a roll of its own.
    const wantsGuns = getGunRate(w) === 0 && w.enemies.length > 0;
    if (wantsGuns) best += 12;
    if ((best > 9 || wantsGuns) && p.dashCharges > 0 && p.dashTimer <= 0 && !this.pending.some((leg) => leg.dash)) {
      for (let d = 1; d < DIRS.length; d += 1) tryLeg(d, true);
    }

    this.last = bestDir;
    this.pending.push({ dir: bestDir, dash: bestDash });
    const now = this.pending.shift()!;
    return { moveX: DIRS[now.dir][0], moveY: DIRS[now.dir][1], dash: now.dash };
  }

  private readBullets(w: EngineWorldState): void {
    const p = w.player;
    const ab = w.arenaBounds;
    const seen: { b: EnemyBullet; urgency: number }[] = [];
    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
      const b = w.enemyBullets[i];
      if (!b.active || (b.piercesPlayer && b.hasHitPlayer)) continue;
      let near: number;
      if (b.kinematic === 'rail_accel' && b.kinStage === 0) {
        const tSnap = Math.max(0, b.kinTriggerAt - b.age);
        const tPre = Math.min(HORIZON, tSnap);
        const tPost = Math.max(0, HORIZON - tSnap);
        const ex = b.x + b.vx * tPre + b.baseVx * b.kinSpeedMult * tPost;
        const ey = b.y + b.vy * tPre + b.baseVy * b.kinSpeedMult * tPost;
        near = distToSegment(p.x, p.y, b.x, b.y, ex, ey) - b.radius;
      } else if (b.kinematic === 'hang_mine') {
        if (b.kinStage === 0) {
          const T = Math.max(0.05, b.kinTriggerAt);
          const u = Math.min(HORIZON, Math.max(0, T - b.age));
          const r0 = Math.max(0, 1 - b.age / T);
          const r1 = Math.max(0, 1 - (b.age + u) / T);
          const ds = (T / 3) * (r0 * r0 * r0 - r1 * r1 * r1);
          near = distToSegment(p.x, p.y, b.x, b.y, b.x + b.baseVx * ds, b.y + b.baseVy * ds) - b.radius;
        } else {
          near = Math.hypot(p.x - b.x, p.y - b.y) - b.radius;
        }
      } else if (b.kinematic === 'boomerang' && b.kinStage < 2) {
        let tOut = 0;
        if (b.kinStage === 0) {
          tOut = Math.max(0, Math.min(HORIZON, b.kinTriggerAt - b.age));
          if (b.vx < 0) tOut = Math.min(tOut, Math.max(0, (ab.minX + 24 - b.x) / b.vx));
          else if (b.vx > 0) tOut = Math.min(tOut, Math.max(0, (ab.maxX - 24 - b.x) / b.vx));
          if (b.vy < 0) tOut = Math.min(tOut, Math.max(0, (ab.minY + 24 - b.y) / b.vy));
          else if (b.vy > 0) tOut = Math.min(tOut, Math.max(0, (ab.maxY - 24 - b.y) / b.vy));
        }
        const ax = Math.max(ab.minX + 16, Math.min(ab.maxX - 16, b.x + b.vx * tOut));
        const ay = Math.max(ab.minY + 16, Math.min(ab.maxY - 16, b.y + b.vy * tOut));
        const tWait = b.kinStage === 0 ? b.kinAuxDuration : Math.max(0, b.kinAuxDuration - b.kinPhaseTimer);
        const tRet = Math.max(0, HORIZON - tOut - tWait);
        const rx = ax - b.baseVx * b.kinSpeedMult * tRet;
        const ry = ay - b.baseVy * b.kinSpeedMult * tRet;
        near =
          Math.min(
            distToSegment(p.x, p.y, b.x, b.y, ax, ay),
            distToSegment(p.x, p.y, ax, ay, rx, ry)
          ) - b.radius;
      } else if (b.kinematic === 'recall') {
        const owner =
          b.ownerId !== undefined
            ? w.enemies.find((e) => e.id === b.ownerId && e.hp > 0 && !e.pendingRemoval)
            : undefined;
        if (!owner) continue;
        if (b.kinStage === 0) {
          const tOut = Math.max(0, Math.min(HORIZON, b.kinTriggerAt - b.age));
          const ax = Math.max(ab.minX + 16, Math.min(ab.maxX - 16, b.x + b.vx * tOut));
          const ay = Math.max(ab.minY + 16, Math.min(ab.maxY - 16, b.y + b.vy * tOut));
          near =
            Math.min(
              distToSegment(p.x, p.y, b.x, b.y, ax, ay),
              distToSegment(p.x, p.y, ax, ay, owner.x, owner.y)
            ) - b.radius;
        } else if (b.kinStage === 1) {
          const tWait = Math.max(0, b.kinAuxDuration - b.kinPhaseTimer);
          const tRet = Math.max(0, HORIZON - tWait);
          const retSpd = Math.hypot(b.baseVx, b.baseVy) * b.kinSpeedMult;
          const dx = owner.x - b.x;
          const dy = owner.y - b.y;
          const distO = Math.hypot(dx, dy) || 1;
          const travel = Math.min(distO, retSpd * tRet);
          near =
            distToSegment(p.x, p.y, b.x, b.y, b.x + (dx / distO) * travel, b.y + (dy / distO) * travel) -
            b.radius;
        } else {
          const dx = owner.x - b.x;
          const dy = owner.y - b.y;
          const distO = Math.hypot(dx, dy) || 1;
          const travel = Math.min(distO, Math.hypot(b.vx, b.vy) * HORIZON);
          near =
            distToSegment(p.x, p.y, b.x, b.y, b.x + (dx / distO) * travel, b.y + (dy / distO) * travel) -
            b.radius;
        }
      } else if (b.kinematic === 'swell') {
        const spd = Math.hypot(b.vx, b.vy);
        const endDist = b.kinDistTraveled + spd * HORIZON;
        const maxR =
          endDist > b.kinTriggerAt
            ? Math.min(b.kinMaxRadius, b.baseRadius + (endDist - b.kinTriggerAt) * b.kinSwellRate)
            : b.radius;
        near = distToSegment(p.x, p.y, b.x, b.y, b.x + b.vx * HORIZON, b.y + b.vy * HORIZON) - maxR;
      } else {
        near = distToSegment(p.x, p.y, b.x, b.y, b.x + b.vx * HORIZON, b.y + b.vy * HORIZON) - b.radius;
      }
      if (near > CRUISE_SPEED * HORIZON + 90) continue;
      // Urgent = passes close and gets here soon.
      seen.push({ b, urgency: near + Math.hypot(b.x - p.x, b.y - p.y) - b.radius });
    }
    seen.sort((a, c) => a.urgency - c.urgency);

    let n = 0;
    for (const { b } of seen.slice(0, TRACKED_BULLETS)) {
      const wavy = b.waveAmp > 0 && b.waveFreq > 0;
      const vx = wavy ? b.baseVx : b.vx;
      const vy = wavy ? b.baseVy : b.vy;
      const seekerPad = b.kinematic === 'lazy_seeker' && b.kinStage === 0 ? 3 : 0;
      const baseHitR = b.radius * (b.radius >= 60 ? 0.95 : 0.88) + HIT_PAD + seekerPad;
      const speed = Math.hypot(vx, vy) || 1;
      const phase0 = Math.sin(b.waveAge * b.waveFreq + b.wavePhase);
      const row = n * (STEPS + 1) * 2;
      const rRow = n * (STEPS + 1);

      if (b.kinematic === 'rail_accel' && b.kinStage === 0) {
        const tSnap = Math.max(0, b.kinTriggerAt - b.age);
        const snapVx = b.baseVx * b.kinSpeedMult;
        const snapVy = b.baseVy * b.kinSpeedMult;
        for (let s = 0; s <= STEPS; s += 1) {
          const t = Math.min(s * STEP, Math.max(0, b.lifetime));
          const tPre = Math.min(t, tSnap);
          const tPost = Math.max(0, t - tSnap);
          this.path[row + s * 2] = b.x + b.vx * tPre + snapVx * tPost;
          this.path[row + s * 2 + 1] = b.y + b.vy * tPre + snapVy * tPost;
          this.reach[rRow + s] = baseHitR;
        }
      } else if (b.kinematic === 'hang_mine') {
        const T = Math.max(0.05, b.kinTriggerAt);
        const tStop = b.kinStage === 0 ? Math.max(0, T - b.age) : 0;
        const r0 = Math.max(0, 1 - b.age / T);
        const r0Cube = r0 * r0 * r0;
        for (let s = 0; s <= STEPS; s += 1) {
          const t = Math.min(s * STEP, Math.max(0, b.lifetime));
          if (b.kinStage === 0) {
            const u = Math.min(t, tStop);
            const r1 = Math.max(0, 1 - (b.age + u) / T);
            const ds = (T / 3) * (r0Cube - r1 * r1 * r1);
            this.path[row + s * 2] = b.x + b.baseVx * ds;
            this.path[row + s * 2 + 1] = b.y + b.baseVy * ds;
          } else {
            this.path[row + s * 2] = b.x;
            this.path[row + s * 2 + 1] = b.y;
          }
          this.reach[rRow + s] = baseHitR;
        }
      } else if (b.kinematic === 'boomerang' && b.kinStage < 2) {
        let tOut = 0;
        if (b.kinStage === 0) {
          tOut = Math.max(0, b.kinTriggerAt - b.age);
          if (b.vx < 0) tOut = Math.min(tOut, Math.max(0, (ab.minX + 24 - b.x) / b.vx));
          else if (b.vx > 0) tOut = Math.min(tOut, Math.max(0, (ab.maxX - 24 - b.x) / b.vx));
          if (b.vy < 0) tOut = Math.min(tOut, Math.max(0, (ab.minY + 24 - b.y) / b.vy));
          else if (b.vy > 0) tOut = Math.min(tOut, Math.max(0, (ab.maxY - 24 - b.y) / b.vy));
        }
        const apexX = Math.max(ab.minX + 16, Math.min(ab.maxX - 16, b.x + b.vx * tOut));
        const apexY = Math.max(ab.minY + 16, Math.min(ab.maxY - 16, b.y + b.vy * tOut));
        const tWait =
          b.kinStage === 0 ? b.kinAuxDuration : Math.max(0, b.kinAuxDuration - b.kinPhaseTimer);
        const retVx = -b.baseVx * b.kinSpeedMult;
        const retVy = -b.baseVy * b.kinSpeedMult;
        for (let s = 0; s <= STEPS; s += 1) {
          const t = Math.min(s * STEP, Math.max(0, b.lifetime));
          if (t <= tOut) {
            this.path[row + s * 2] = b.x + b.vx * t;
            this.path[row + s * 2 + 1] = b.y + b.vy * t;
          } else if (t <= tOut + tWait) {
            this.path[row + s * 2] = apexX;
            this.path[row + s * 2 + 1] = apexY;
          } else {
            const tRet = t - tOut - tWait;
            this.path[row + s * 2] = apexX + retVx * tRet;
            this.path[row + s * 2 + 1] = apexY + retVy * tRet;
          }
          this.reach[rRow + s] = baseHitR;
        }
      } else if (b.kinematic === 'recall') {
        const owner =
          b.ownerId !== undefined
            ? w.enemies.find((e) => e.id === b.ownerId && e.hp > 0 && !e.pendingRemoval)
            : undefined;
        const ox = owner ? owner.x : b.x;
        const oy = owner ? owner.y : b.y;
        const retSpd = Math.hypot(b.baseVx, b.baseVy) * b.kinSpeedMult;
        const triggerAt = Math.max(0.05, b.kinTriggerAt);
        const brakeDur = Math.min(triggerAt, Math.max(0.05, b.kinBrakeDuration));
        const brakeStart = triggerAt - brakeDur;
        const tOut = b.kinStage === 0 ? Math.max(0, triggerAt - b.age) : 0;
        const outTravel = (u: number): number => {
          const a0 = b.age;
          const a1 = Math.min(triggerAt, b.age + u);
          if (a1 <= a0) return 0;
          const constEnd = Math.min(a1, brakeStart);
          let ds = Math.max(0, constEnd - a0);
          const b0 = Math.max(a0, brakeStart);
          if (a1 > b0) {
            const f0 = (b0 - brakeStart) / brakeDur;
            const f1 = (a1 - brakeStart) / brakeDur;
            ds += (a1 - b0) * (1 - 0.5 * (f0 + f1));
          }
          return ds;
        };
        const stopDs = b.kinStage === 0 ? outTravel(tOut) : 0;
        const apexX =
          b.kinStage === 0
            ? Math.max(ab.minX + 16, Math.min(ab.maxX - 16, b.x + b.baseVx * stopDs))
            : b.x;
        const apexY =
          b.kinStage === 0
            ? Math.max(ab.minY + 16, Math.min(ab.maxY - 16, b.y + b.baseVy * stopDs))
            : b.y;
        const tWait =
          b.kinStage === 0
            ? b.kinAuxDuration
            : b.kinStage === 1
              ? Math.max(0, b.kinAuxDuration - b.kinPhaseTimer)
              : 0;
        const rdx = ox - apexX;
        const rdy = oy - apexY;
        const rDist = Math.hypot(rdx, rdy) || 1;
        for (let s = 0; s <= STEPS; s += 1) {
          const t = Math.min(s * STEP, Math.max(0, b.lifetime));
          if (b.kinStage === 0 && t <= tOut) {
            const ds = outTravel(t);
            this.path[row + s * 2] = Math.max(ab.minX + 16, Math.min(ab.maxX - 16, b.x + b.baseVx * ds));
            this.path[row + s * 2 + 1] = Math.max(ab.minY + 16, Math.min(ab.maxY - 16, b.y + b.baseVy * ds));
          } else if (t <= tOut + tWait) {
            this.path[row + s * 2] = apexX;
            this.path[row + s * 2 + 1] = apexY;
          } else {
            const tRet = t - tOut - tWait;
            const stepD = Math.min(rDist, retSpd * tRet);
            this.path[row + s * 2] = apexX + (rdx / rDist) * stepD;
            this.path[row + s * 2 + 1] = apexY + (rdy / rDist) * stepD;
          }
          this.reach[rRow + s] = baseHitR;
        }
      } else if (b.kinematic === 'swell') {
        const spd = Math.hypot(vx, vy);
        for (let s = 0; s <= STEPS; s += 1) {
          const t = Math.min(s * STEP, Math.max(0, b.lifetime));
          this.path[row + s * 2] = b.x + vx * t;
          this.path[row + s * 2 + 1] = b.y + vy * t;
          const dist = b.kinDistTraveled + spd * t;
          const rNow =
            dist > b.kinTriggerAt
              ? Math.min(b.kinMaxRadius, b.baseRadius + (dist - b.kinTriggerAt) * b.kinSwellRate)
              : b.baseRadius;
          this.reach[rRow + s] = rNow * (rNow >= 60 ? 0.95 : 0.88) + HIT_PAD;
        }
      } else {
        for (let s = 0; s <= STEPS; s += 1) {
          const t = Math.min(s * STEP, Math.max(0, b.lifetime));
          const side = wavy
            ? b.waveAmp * (Math.sin((b.waveAge + t) * b.waveFreq + b.wavePhase) - phase0)
            : 0;
          this.path[row + s * 2] = b.x + vx * t - (vy / speed) * side;
          this.path[row + s * 2 + 1] = b.y + vy * t + (vx / speed) * side;
          this.reach[rRow + s] = baseHitR;
        }
      }
      this.hurt[n] = b.damage;
      n += 1;
    }
    this.bulletCount = n;
  }

  private rollout(
    w: EngineWorldState,
    dir: number,
    dash: boolean,
    fromStep: number,
    toStep: number,
    from: RolloutState,
    limit: number
  ): RolloutState {
    let { x, y, vx, vy, safeUntil } = from;
    const def = w.defenseProfile;
    const ab = w.arenaBounds;
    const [ix, iy] = DIRS[dir];
    const norm = ix !== 0 && iy !== 0 ? Math.SQRT1_2 : 1;
    const speed = CRUISE_SPEED * def.moveSpeedMult * (w.player.webSlowed ? w.player.webSlowMult : 1);
    // Crosswind is part of the target velocity (engine/playerUpdate.ts).
    const wind = w.crosswindDir * w.crosswindStrength;
    const accel = 1 - Math.exp(-16 * STEP);
    let cost = 0;

    for (let s = fromStep; s < toStep; s += 1) {
      const t0 = s * STEP;
      const t1 = t0 + STEP;
      const rollEnd = fromStep * STEP + def.dashDurationSec;
      const rolling = dash && t0 < rollEnd;
      if (rolling) {
        vx = ix * norm * def.dashSpeed;
        vy = iy * norm * def.dashSpeed;
        safeUntil = Math.max(safeUntil, Math.min(t1, rollEnd));
      } else {
        vx += (ix * norm * speed + wind - vx) * accel;
        vy += (iy * norm * speed - vy) * accel;
      }
      let nx = Math.max(ab.minX + 22, Math.min(ab.maxX - 22, x + vx * STEP));
      let ny = Math.max(ab.minY + 22, Math.min(ab.maxY - 22, y + vy * STEP));
      for (const t of this.pulls) {
        const [dx, dy] = pullStep(t, nx, ny, t0, t1);
        nx += dx;
        ny += dy;
      }

      if (t1 > safeUntil) {
        let hit = 0;
        let graze = 0;
        for (let i = 0; i < this.bulletCount; i += 1) {
          const at = i * (STEPS + 1) * 2 + s * 2;
          const r = this.reach[i * (STEPS + 1) + s + 1];
          const rx0 = x - this.path[at];
          const ry0 = y - this.path[at + 1];
          const span = r + NEAR_PAD + 70;
          if (rx0 > span || rx0 < -span || ry0 > span || ry0 < -span) continue;
          const d = sweptDist(rx0, ry0, nx - this.path[at + 2], ny - this.path[at + 3]);
          if (d <= r) hit = Math.max(hit, this.hurt[i]);
          else if (d <= r + NEAR_PAD) graze += (1 - (d - r) / NEAR_PAD) * 0.6;
        }
        for (const t of this.threats) {
          if (t.damage > hit && connects(t, x, y, nx, ny, t0, t1)) hit = t.damage;
          else if (t.kind === 'slow' && t.from <= t1 && t.to >= t0 && Math.hypot(nx - t.x, ny - t.y) <= t.r + 5) {
            graze += 0.25;
          }
        }
        cost += graze;
        if (hit > 0) {
          // Later hits are less certain, so they count for less.
          cost += Math.max(6, hit) * (1.6 - t1 / HORIZON);
          safeUntil = t1 + POST_HIT_INVULN;
        }
        if (cost >= limit) return { cost: Infinity, x, y, vx, vy, safeUntil };
      }
      x = nx;
      y = ny;
    }
    return { cost, x, y, vx, vy, safeUntil };
  }

  /** Mild preferences: room to dodge, sensible firing range, objectives and pickups. */
  private positionCost(w: EngineWorldState, x: number, y: number): number {
    let cost = 0;
    const wall = Math.min(x, WORLD_W - x, y, WORLD_H - y);
    if (wall < 130) cost += ((130 - wall) / 130) * 3;

    for (const t of this.threats) cost += lingeringCost(t, x, y);

    let nearest = Infinity;
    for (const e of w.enemies) {
      if (e.hp > 0) nearest = Math.min(nearest, Math.hypot(e.x - x, e.y - y) - e.radius);
    }
    if (nearest < this.rangeMin) cost += ((this.rangeMin - nearest) / this.rangeMin) * 4;
    else if (nearest < Infinity && nearest > this.rangeMax) cost += Math.min(3, (nearest - this.rangeMax) / 150);
    if (nearest === Infinity) cost += Math.hypot(x - WORLD_W / 2, y - WORLD_H * 0.6) / 400;

    // Fresh edge warnings: do not sit on the spawn point.
    for (const s of w.spawnWarnings) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < 200) cost += ((200 - d) / 200) * 2;
    }

    const cloud = getCloudEdge(w);
    if (cloud !== null && y < cloud + 60) cost += 4 + (cloud + 60 - y) / 60;
    cost += partPull(w, x, y) + ringPull(w, x, y);

    const wantsHull = w.player.hp < w.player.maxHp;
    let lure = 0;
    for (const d of w.lootDrops) {
      const value = d.kind === 'repair_rivet' ? (wantsHull ? 2.5 : 0.2) : d.kind === 'overcharge_cell' ? 1.5 : 0.8;
      const gap = Math.max(0, Math.hypot(d.x - x, d.y - y) - w.defenseProfile.pickupMagnetRadius);
      lure = Math.max(lure, value * Math.max(0, 1 - gap / 700));
    }
    return cost - lure;
  }
}
