/**
 * What the headless pilot can see: enemy bullets, bodies, hazard telegraphs and boss wind-ups,
 * read from the live world and turned into simple shapes with a time window. Only state the
 * renderer already draws for a player is used (docs/VERIFICATION_RULES.md).
 */
import { ENEMY_BULLET_SPEED_MULT } from '../../src/game/world/enemyBullets';
import { getCutFuse, getEclipseTurnRate } from '../../src/game/engine/nyxHazards';
import { getStrikeIn, getStrikeStrips } from '../../src/game/engine/processionHazard';
import type { EnemyUnit } from '../../src/game/world/enemyTypes';
import type { EngineWorldState } from '../../src/game/world/worldTypes';
import { readTrick } from './trickThreats';

/** Times are seconds from now. `damage` is what the shape deals if it connects. */
export type Threat =
  | { kind: 'blast'; x: number; y: number; r: number; at: number; damage: number }
  | { kind: 'box'; x: number; y: number; hw: number; hh: number; at: number; damage: number }
  | {
      kind: 'segment';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      vx?: number;
      vy?: number;
      hw: number;
      from: number;
      to: number;
      damage: number;
    }
  | {
      kind: 'wall';
      axis: 'horizontal' | 'vertical';
      pos: number;
      speed: number;
      gapCenter: number;
      gapHalfWidth: number;
      halfThickness: number;
      from: number;
      to: number;
      damage: number;
    }
  | {
      kind: 'sweep';
      x: number;
      y: number;
      a0: number;
      a1: number;
      length: number;
      hw: number;
      from: number;
      to: number;
      damage: number;
    }
  | {
      kind: 'ring';
      x: number;
      y: number;
      r0: number;
      /** Negative for a ring that closes in. */
      speed: number;
      /** A closing ring is gone once it is this small. */
      minR?: number;
      maxR: number;
      half: number;
      from: number;
      to: number;
      gaps: number[];
      gapHalf: number;
      gapSpin: number;
      safeR: number;
      damage: number;
    }
  | {
      kind: 'outside';
      zone: EngineWorldState['sanctuaryZones'][number];
      from: number;
      to: number;
      damage: number;
    }
  | {
      /** Everything outside a slowly turning band burns at each of `flares`. */
      kind: 'shade';
      x: number;
      y: number;
      angle: number;
      turn: number;
      hw: number;
      twoSided: boolean;
      flares: { at: number; inverted: boolean }[];
      burn: number;
      damage: number;
    }
  | { kind: 'slow'; x: number; y: number; r: number; from: number; to: number; damage: number }
  /** Drags the plane towards (x, y) at `strength` px/s in the middle, 45% of that at the rim. */
  | { kind: 'pull'; x: number; y: number; r: number; strength: number; from: number; to: number; damage: number }
  | { kind: 'body'; x: number; y: number; vx: number; vy: number; r: number; damage: number };

type HazardReader = (w: EngineWorldState, out: Threat[]) => void;

const FAR = 1500;

function ray(
  x: number,
  y: number,
  angle: number,
  length: number,
  hw: number,
  from: number,
  to: number,
  damage: number
): Threat {
  return {
    kind: 'segment',
    x1: x,
    y1: y,
    x2: x + Math.cos(angle) * length,
    y2: y + Math.sin(angle) * length,
    hw,
    from,
    to,
    damage,
  };
}

/** Bounty and Endless-only hazards: no 3-act encounter spawns them, so the pilot ignores them. */
const notInRuns: HazardReader = () => {};

/**
 * One reader per `HAZARD_REGISTRY` key. `simPilot.test.ts` fails when a new hazard is registered
 * without a row here, so the pilot can never silently go blind to one.
 */
export const HAZARD_READERS: Record<string, HazardReader> = {
  lavaFissures: (w, out) => {
    for (const f of w.lavaFissures) {
      out.push({ kind: 'blast', x: f.x, y: f.y, r: f.radius, at: f.duration - f.age, damage: f.damage });
    }
  },
  runeSeals: (w, out) => {
    for (const s of w.runeSeals) {
      const left = s.duration - s.age;
      if (s.isBoneCage) {
        const gate = s.gateAngle ?? 0;
        out.push({
          kind: 'ring',
          x: s.x,
          y: s.y,
          r0: s.radius,
          speed: 0,
          maxR: s.radius + 1,
          half: 13,
          from: Math.max(0, 0.48 - s.age),
          to: left,
          gaps: [gate, gate + Math.PI],
          gapHalf: 0.49,
          gapSpin: s.gateRotSpeed ?? 0,
          safeR: 0,
          damage: s.damage,
        });
      } else {
        out.push({ kind: 'blast', x: s.x, y: s.y, r: s.radius, at: left, damage: s.damage });
      }
      if (s.isVoidWell) {
        // Same reach and strength as `updateRuneSeals`; `simPilot.test.ts` compares the two.
        out.push({
          kind: 'pull',
          x: s.x,
          y: s.y,
          r: s.radius * 1.48,
          strength: Math.min(135, s.pullStrength ?? 58),
          from: Math.max(0, 0.3 - s.age),
          to: left,
          damage: 0,
        });
      }
    }
  },
  sanctuaryZones: (w, out) => {
    for (const z of w.sanctuaryZones) {
      out.push({
        kind: 'outside',
        zone: z,
        from: Math.max(0, z.telegraphSec - z.age),
        to: z.duration - z.age,
        damage: z.damage,
      });
    }
  },
  mawLanterns: (w, out) => {
    for (const l of w.mawLanterns) {
      out.push({
        kind: 'ring',
        x: l.x,
        y: l.y,
        r0: 16,
        speed: l.ringBulletSpeed * ENEMY_BULLET_SPEED_MULT,
        maxR: FAR,
        half: 7,
        from: Math.max(0, l.telegraphSec - l.age),
        to: 9,
        gaps: [l.gapAngle],
        gapHalf: l.gapHalfAngle,
        gapSpin: 0,
        safeR: 0,
        damage: l.damage,
      });
    }
  },
  mawJawRails: (w, out) => {
    const b = w.arenaBounds;
    for (const r of w.mawJawRails) {
      const from = Math.max(0, r.telegraphSec - r.age);
      const hw = Math.max(24, r.halfHeight * 0.875) + Math.abs(r.laneShiftY) + 6;
      const vertical = r.axis === 'vertical';
      const cx = r.x ?? (b.minX + b.maxX) / 2;
      out.push({
        kind: 'segment',
        x1: vertical ? cx : b.minX,
        y1: vertical ? b.minY : r.y,
        x2: vertical ? cx : b.maxX,
        y2: vertical ? b.maxY : r.y,
        hw,
        from,
        to: from + 1.5,
        damage: r.damage,
      });
    }
  },
  prismTripwires: (w, out) => {
    for (const t of w.prismTripwires) {
      out.push({
        kind: 'segment',
        x1: t.x1,
        y1: t.y1,
        x2: t.x2,
        y2: t.y2,
        hw: t.halfWidth,
        from: Math.max(0, t.telegraphSec - t.age),
        to: t.telegraphSec + t.activeSec - t.age,
        damage: t.damage,
      });
    }
  },
  haloMines: (w, out) => {
    for (const m of w.haloMines) {
      out.push({
        kind: 'ring',
        x: m.x,
        y: m.y,
        r0: m.currentRadius,
        speed: m.direction === 'implode' ? -m.expandSpeed : m.expandSpeed,
        minR: m.direction === 'implode' ? (m.minRadius ?? 18) : 0,
        maxR: m.maxRadius,
        half: m.ringThickness * 0.5,
        from: Math.max(0, m.telegraphSec - m.age),
        to: 9,
        gaps: [m.gapAngle],
        gapHalf: m.gapHalfAngle,
        gapSpin: 0,
        safeR: m.centerSafeRadius ?? 0,
        damage: m.damage,
      });
    }
  },
  prismPylons: (w, out) => {
    for (const p of w.prismPylons) {
      const from = p.telegraphSec - p.age;
      if (from + 0.34 <= 0) continue;
      out.push(ray(p.x, p.y, p.aimAngle, 920, 9, Math.max(0, from), from + 0.34, p.damage));
    }
  },
  solarSundials: (w, out) => {
    for (const s of w.solarSundials) {
      const lockIn = Math.max(0, s.telegraphSec * 0.68 - s.age);
      const count = Math.max(2, s.spokeCount);
      for (let k = 0; k < count; k += 1) {
        const a = s.baseAngle + s.rotationSpeed * lockIn + (k / count) * Math.PI * 2;
        const from = s.telegraphSec - s.age;
        out.push(ray(s.x, s.y, a, s.spokeLength, s.halfWidth, Math.max(0, from), from + s.activeSec, s.damage));
      }
    }
  },
  vaultLockboxes: (w, out) => {
    for (const b of w.vaultLockboxes) {
      out.push({ kind: 'box', x: b.x, y: b.y, hw: b.halfW, hh: b.halfH, at: b.duration - b.age, damage: b.damage });
    }
  },
  volatileBlasts: (w, out) => {
    for (const v of w.volatileBlasts) {
      out.push({ kind: 'blast', x: v.x, y: v.y, r: v.radius, at: v.duration - v.age, damage: v.damage });
    }
  },
  webSlowZones: (w, out) => {
    for (const z of w.webSlowZones) {
      out.push({
        kind: 'slow',
        x: z.x,
        y: z.y,
        r: z.radius,
        from: Math.max(0, z.telegraphSec - z.age),
        to: z.duration - z.age,
        damage: 0,
      });
    }
  },
  activeHooks: (w, out) => {
    for (const h of w.activeHooks) {
      if (h.state !== 'extending') continue;
      out.push({ kind: 'body', x: h.x, y: h.y, vx: h.vx, vy: h.vy, r: 11, damage: h.damage });
    }
  },
  bossBeams: (w, out) => {
    for (const b of w.bossBeams) {
      out.push({
        kind: 'sweep',
        x: b.x,
        y: b.y,
        a0: b.angle,
        a1: b.sweepEndAngle,
        length: b.length,
        hw: b.halfWidth,
        from: 0,
        to: b.duration - b.age,
        damage: b.damage,
      });
    }
  },
  empSqualls: (w, out) => {
    for (const sq of w.empSqualls) {
      if (sq.style !== 'card_wall') continue;
      // Only show delayed Elite walls once their edge warning appears to a player.
      if (sq.age < (sq.delaySec ?? 0)) continue;
      const from = Math.max(0, sq.telegraphSec - sq.age);
      out.push({
        kind: 'wall',
        axis: sq.axis,
        pos: sq.pos,
        speed: sq.speed,
        gapCenter: sq.gapCenter,
        gapHalfWidth: sq.gapHalfWidth,
        halfThickness: sq.halfThickness,
        from,
        to: from + 4.0,
        damage: sq.damage,
      });
    }
  },
  twinLinkConduits: (w, out) => {
    for (const link of w.twinLinkConduits) {
      if (link.style !== 'card_wire') continue;
      if (link.phase !== 'warning' && link.phase !== 'live') continue;
      const eA = w.enemies.find((e) => e.id === link.enemyAId && e.hp > 0 && !e.pendingRemoval);
      const eB =
        link.enemyBId >= 0
          ? w.enemies.find((e) => e.id === link.enemyBId && e.hp > 0 && !e.pendingRemoval)
          : undefined;
      if (!eA || (link.enemyBId >= 0 && !eB) || (link.enemyBId < 0 && !link.chip)) continue;
      const ax = eA.x;
      const ay = eA.y;
      const bx = eB ? eB.x : link.chip!.x;
      const by = eB ? eB.y : link.chip!.y;
      const warnSec = link.warningSec ?? 0.7;
      const liveSec = link.liveSec ?? 1.6;
      const t = link.phaseTimer ?? 0;
      const from = link.phase === 'warning' ? Math.max(0, warnSec - t) : 0;
      const liveLeft = link.phase === 'live' ? Math.max(0, liveSec - t) : liveSec;
      const speed = link.sweepSpeed ?? 110;
      const svx = (link.sweepDx ?? 0) * speed;
      const svy = (link.sweepDy ?? 1) * speed;
      const spin = link.spinSpeed ?? 0;

      if (Math.abs(spin) > 1e-4) {
        // Elite turning wire: slice into short rotated segments so SimPilot tracks the turn.
        const mx0 = (ax + bx) * 0.5;
        const my0 = (ay + by) * 0.5;
        const hx0 = (bx - ax) * 0.5;
        const hy0 = (by - ay) * 0.5;
        const step = 0.35;
        for (let off = 0; off < Math.min(liveLeft, 1.4); off += step) {
          const midT = off + step * 0.5;
          const ang = spin * midT;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const nhx = hx0 * c - hy0 * s;
          const nhy = hx0 * s + hy0 * c;
          const mx = mx0 + svx * midT;
          const my = my0 + svy * midT;
          out.push({
            kind: 'segment',
            x1: mx - nhx,
            y1: my - nhy,
            x2: mx + nhx,
            y2: my + nhy,
            hw: 9,
            from: from + off,
            to: from + Math.min(liveLeft, off + step),
            damage: link.damage,
          });
        }
      } else {
        out.push({
          kind: 'segment',
          x1: ax,
          y1: ay,
          x2: bx,
          y2: by,
          vx: svx,
          vy: svy,
          hw: 7,
          from,
          to: from + liveLeft,
          damage: link.damage,
        });
      }
    }
  },
  cardDealerLanes: (w, out) => {
    for (const h of w.cardDealerLanes) {
      // Pilot must NOT see which lane is live before the reveal (or before Find the Lady swaps settle).
      if (!h.revealed) continue;
      const strikeStart = h.findTheLady
        ? h.findTheLady.peekSec + h.findTheLady.swaps.length * h.findTheLady.swapSec + h.findTheLady.settleSec
        : h.dealSec + h.revealSec;
      const from = Math.max(0, strikeStart - h.age);
      const to = strikeStart + h.strikeSec - h.age;
      if (to <= 0) continue;
      const nx = -h.dirY;
      const ny = h.dirX;
      for (const lane of h.lanes) {
        if (!lane.isLive) continue;
        const cx = h.originX + nx * lane.offset;
        const cy = h.originY + ny * lane.offset;
        out.push({
          kind: 'segment',
          x1: cx - h.dirX * FAR,
          y1: cy - h.dirY * FAR,
          x2: cx + h.dirX * FAR,
          y2: cy + h.dirY * FAR,
          hw: h.laneWidth * 0.5,
          from,
          to,
          damage: h.damage,
        });
      }
    }
  },
  moonEclipses: (w, out) => {
    for (const h of w.moonEclipses) {
      if (h.hasHitPlayer) continue;
      const first = h.riseSec - h.age;
      out.push({
        kind: 'shade',
        x: h.x,
        y: h.y,
        angle: h.angle,
        turn: getEclipseTurnRate(h, Math.hypot(w.player.x - h.x, w.player.y - h.y)),
        hw: h.halfWidth,
        twoSided: h.twoSided,
        flares: h.flares.map((f) => ({ at: first + f.at, inverted: f.inverted })).filter((f) => f.at + h.burnSec > 0),
        burn: h.burnSec,
        damage: h.damage,
      });
    }
  },
  fencingCuts: (w, out) => {
    for (const h of w.fencingCuts) {
      if (h.hasHitPlayer) continue;
      const fuse = getCutFuse(h);
      if (fuse === Infinity) continue;
      out.push({
        kind: 'segment',
        x1: h.x1,
        y1: h.y1,
        x2: h.endX,
        y2: h.endY,
        hw: h.halfWidth,
        from: Math.max(0, fuse),
        to: fuse + h.burstSec,
        damage: h.damage,
      });
    }
  },
  processions: (w, out) => {
    for (const h of w.processions) {
      // Only the two strikes that are marked.
      const next = h.strikes.map((_, n) => n).filter((n) => getStrikeIn(h, n) > -h.strikeSec);
      for (const n of next.slice(0, 2)) {
        for (const r of getStrikeStrips(w, h, n)) {
          const tall = r.h > r.w;
          const from = getStrikeIn(h, n);
          out.push({
            kind: 'segment',
            x1: tall ? r.x + r.w / 2 : r.x,
            y1: tall ? r.y : r.y + r.h / 2,
            x2: tall ? r.x + r.w / 2 : r.x + r.w,
            y2: tall ? r.y + r.h : r.y + r.h / 2,
            // The pilot pads every shape by its wings; a column only counts the middle of the plane.
            hw: Math.min(r.w, r.h) / 2 - 8,
            from: Math.max(0, from),
            to: from + h.strikeSec,
            damage: h.damage,
          });
        }
      }
    }
  },
  sirenBeacons: notInRuns,
  heistFlares: notInRuns,
  stormEye: notInRuns,
  mawVortexes: notInRuns,
  trick: readTrick,
};

/** Contact radius the engine uses: enemy radius x 0.85 (`engine/enemyUpdate.ts`). */
const BODY_SCALE = 0.85;
const BODY_DAMAGE = 12;
/** Planning weight for wind-ups whose shot damage is not known until it fires. */
const WINDUP_DAMAGE = 14;

function readRook(e: EnemyUnit, out: Threat[]): void {
  const st = e.rook;
  if (!st) return;
  const r = e.radius * BODY_SCALE;
  if (st.dive && (st.mode === 'dive_tell' || st.mode === 'dive')) {
    const from = st.mode === 'dive_tell' ? st.timer : 0;
    const left = st.mode === 'dive_tell' ? st.dive.dur : st.dive.dur - st.dive.t;
    const x1 = st.mode === 'dive' ? e.x : st.dive.ax;
    const y1 = st.mode === 'dive' ? e.y : st.dive.ay;
    out.push({ kind: 'segment', x1, y1, x2: st.dive.bx, y2: st.dive.by, hw: r, from, to: from + left, damage: BODY_DAMAGE });
  }
  if (st.mode === 'lane_tell' || st.mode === 'strafe') {
    const start = st.mode === 'lane_tell' ? st.timer : 0;
    for (let i = st.laneIndex; i < st.lanes.length; i += 1) {
      const lane = st.lanes[i];
      // The lanes fire in order, roughly one second each at strafe speed.
      const from = start + Math.max(0, i - st.laneIndex) * 0.8;
      out.push({
        kind: 'segment',
        x1: lane.ax,
        y1: lane.ay,
        x2: lane.bx,
        y2: lane.by,
        hw: lane.halfWidth,
        from,
        to: from + 1.5,
        damage: WINDUP_DAMAGE,
      });
    }
  }
  for (const c of st.decoys) {
    out.push({ kind: 'blast', x: c.x, y: c.y, r: 40, at: c.fuse, damage: BODY_DAMAGE });
  }
}

function readEnemy(e: EnemyUnit, out: Threat[]): void {
  if (e.kind !== 'treasure_cat') {
    out.push({ kind: 'body', x: e.x, y: e.y, vx: e.vx, vy: e.vy, r: e.radius * BODY_SCALE, damage: BODY_DAMAGE });
  }
  if (e.rook) {
    readRook(e, out);
    return;
  }

  // Baron Ignis: rail from his hull to the marked crater, then the slam itself.
  if (e.bossSlamState === 'telegraph' || e.bossSlamState === 'plunge') {
    const x2 = e.bossSlamTargetX ?? e.x;
    const y2 = e.bossSlamTargetY ?? e.y;
    const from = e.bossSlamState === 'telegraph' ? e.telegraphTimer : 0;
    const land = from + (e.bossSlamState === 'plunge' ? (e.bossSlamTimer ?? 0) : 0.32);
    out.push({ kind: 'segment', x1: e.x, y1: e.y, x2, y2, hw: e.radius * BODY_SCALE, from, to: land, damage: BODY_DAMAGE });
    out.push({ kind: 'blast', x: x2, y: y2, r: e.bossSpecialRadius ?? 110, at: land, damage: 25 });
    return;
  }

  if (e.kind === 'vault_persian' && e.isMiniboss && (e.aceSpecialTelegraph ?? 0) > 0) {
    const tAce = e.aceSpecialTelegraph ?? 0;
    const spread = e.phase >= 2 ? 0.3 : 0.45;
    const aim = e.aceSpecialAngle ?? e.angle;
    out.push(ray(e.x, e.y, aim - spread, FAR, 12, tAce, tAce + 1.2, WINDUP_DAMAGE));
    out.push(ray(e.x, e.y, aim + spread, FAR, 12, tAce, tAce + 1.2, WINDUP_DAMAGE));
    return;
  }

  if (e.telegraphTimer <= 0) return;
  const t = e.telegraphTimer;
  switch (e.kind) {
    case 'boss_zeppelin':
      // Colossal yarn-ball lane.
      out.push(ray(e.x, e.y, e.telegraphAngle, FAR, (e.bossSpecialRadius ?? 168) * 0.95, t, t + 1.6, WINDUP_DAMAGE));
      break;
    case 'boss_purrdition': {
      // Hose cone: same arc and sweep direction as his drawn telegraph.
      const arc = e.phase === 3 ? 0.82 : e.phase === 2 ? 0.68 : 0.54;
      const dir = e.hoseSweepDir ?? 1;
      const base = e.hoseBaseAngle ?? Math.PI / 2;
      out.push({
        kind: 'sweep',
        x: e.x,
        y: e.y + 42,
        a0: base - arc * 0.5 * dir,
        a1: base + arc * 0.5 * dir,
        length: 980,
        hw: 23,
        from: t,
        to: t + 0.9,
        damage: 20,
      });
      break;
    }
    case 'boss_arachne':
      for (const a of e.bossSpecialLanes ?? [e.telegraphAngle]) {
        out.push(ray(e.x, e.y, a, FAR, 8, t, t + 1.2, WINDUP_DAMAGE));
      }
      break;
    case 'void_tuxedo':
      if (e.dashState === 'lunge') {
        out.push(ray(e.x, e.y, e.telegraphAngle, FAR, 8, t, t + 0.6, WINDUP_DAMAGE));
        break;
      }
      // His own body, down the drawn dash line.
      out.push({
        kind: 'segment',
        x1: e.x,
        y1: e.y,
        x2: e.cutLegs?.at(-1)?.x2 ?? e.x,
        y2: e.cutLegs?.at(-1)?.y2 ?? e.y,
        hw: e.radius * BODY_SCALE,
        from: t,
        to: t + 0.75,
        damage: BODY_DAMAGE,
      });
      break;
    case 'vault_munchkin': {
      const offs = e.isElite ? [-0.6, -0.3, 0, 0.3, 0.6] : [-0.35, 0, 0.35];
      for (const off of offs) {
        out.push(ray(e.x, e.y, e.telegraphAngle + off, 420, 8, t, t + 0.9, WINDUP_DAMAGE * 0.5));
      }
      break;
    }
    case 'vault_korat': {
      for (const off of [-0.42, 0, 0.42]) {
        out.push(ray(e.x, e.y, e.telegraphAngle + off, 600, 14, t, t + 0.9, WINDUP_DAMAGE * 0.6));
      }
      break;
    }
    default:
      // Snipers and other aimed wind-ups: stay off the drawn sightline when it goes off.
      out.push(ray(e.x, e.y, e.telegraphAngle, FAR, 8, t, t + 0.6, WINDUP_DAMAGE * 0.5));
  }
}

export function readThreats(w: EngineWorldState): Threat[] {
  const out: Threat[] = [];
  for (const read of Object.values(HAZARD_READERS)) read(w, out);
  // Flak Barrage Sky Event rings live outside the hazard registry.
  for (const z of w.flakZones) {
    out.push({ kind: 'blast', x: z.x, y: z.y, r: z.radius, at: z.duration - z.age, damage: 18 });
  }
  for (const e of w.enemies) {
    if (e.hp > 0 && !e.pendingRemoval) readEnemy(e, out);
  }
  return out;
}
