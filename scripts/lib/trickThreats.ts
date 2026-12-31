/** What the pilot sees of an Ascension 6 trick (`src/game/tricks`): only what is drawn. */
import { ROPE_HALF } from '../../src/game/tricks/act1Tricks';
import { BOILER_RADIUS, SNAKE_DELAY, snakeJoints, trailBurns } from '../../src/game/tricks/act2Tricks';
import { hangingShots, HAVEN_RADIUS, shieldAt, THROWN_SHIELD_RADIUS } from '../../src/game/tricks/act3Tricks';
import {
  ANCHOR_RADIUS,
  JAW_BITES,
  JAW_OPENS_SEC,
  SEARCHLIGHT_LENGTH,
} from '../../src/game/tricks/mawTricks';
import { CURSE_RADIUS, STONE_HALF_WIDTH } from '../../src/game/tricks/sanctumTricks';
import {
  BALANCE_BEAM_HW,
  BALANCE_BEAM_LEN,
  BALANCE_HOLD_SEC,
  BALANCE_SWING_SEC,
  balanceBeamAngles,
  COIN_ROLL_RADIUS,
  coinRollPos,
  LOCKIN_HALF,
  LOCKIN_OPEN_SEC,
  LOCKIN_WALL_HW,
  lockInWalls,
} from '../../src/game/tricks/treasuryTricks';
import {
  HOT_CHIP_RADIUS,
  shownTheDoorLanding,
  SWITCH_BURST_DELAY,
  SWITCH_BURST_RADIUS,
} from '../../src/game/tricks/rookTricks';
import {
  FENCING_FAR,
  FENCING_MARK_SEC,
  FENCING_NEAR,
  TRANSIT_RADIUS,
  TRANSIT_SPEED,
  TRANSIT_SWAP_SEC,
  transitMoons,
} from '../../src/game/tricks/nyxTricks';
import type { TrickState } from '../../src/game/tricks/trickTypes';
import type { EnemyKind, EnemyUnit } from '../../src/game/world/enemyTypes';
import type { EngineWorldState } from '../../src/game/world/worldTypes';
import type { Threat } from './pilotThreats';

type TrickReader = (s: TrickState, e: EnemyUnit, w: EngineWorldState, out: Threat[]) => void;

/** Tricks not listed here only fire bullets or ram, which the pilot sees anyway. */
const TRICK_READERS: Partial<Record<EnemyKind, TrickReader>> = {
  calico_bomber: (s, _e, _w, out) => {
    const [dx, dy] = [-Math.sin(s.angle) * (ROPE_HALF + 10), Math.cos(s.angle) * (ROPE_HALF + 10)];
    // Two stretches, so it plans for where the rope will be.
    for (const [from, to] of [[0, 0.5], [0.5, 1.1]]) {
      const far = Math.max(0, s.t + (from + to) / 2) * 95 - Math.max(0, s.t) * 95;
      const [x, y] = [s.x + Math.cos(s.angle) * far, s.y + Math.sin(s.angle) * far];
      out.push({
        kind: 'segment', x1: x - dx, y1: y - dy, x2: x + dx, y2: y + dy, hw: 30,
        from: Math.max(from, -s.t), to: Math.max(to, -s.t), damage: s.attack.damage,
      });
    }
  },
  siamese_sniper: (s, _e, _w, out) => {
    if (s.t < s.meter - 0.6 || s.points.length === 0) return;
    for (const p of s.points) {
      out.push({ kind: 'segment', x1: p.x, y1: p.y, x2: s.x, y2: s.y, hw: 8, from: s.meter - s.t, to: s.meter - s.t + 1, damage: s.attack.damage });
    }
  },
  spider_skitter: (s, e, _w, out) => {
    if (s.t < 0.52 || s.t > 0.95) return;
    out.push({
      kind: 'segment', x1: e.x, y1: e.y, x2: e.x + Math.cos(s.angle) * 320, y2: e.y + Math.sin(s.angle) * 320,
      hw: e.radius, from: 0.9 - s.t, to: 1.45 - s.t, damage: 12,
    });
  },
  spider_weaver: (s, _e, _w, out) => {
    if (s.t >= 0 && s.meter < 0) {
      out.push({ kind: 'body', x: s.x, y: s.y, vx: Math.cos(s.angle) * 560, vy: Math.sin(s.angle) * 560, r: 9, damage: 8 });
    }
  },
  magma_lynx: (s, e, _w, out) => {
    if (s.t < 0) {
      out.push({ kind: 'segment', x1: e.x, y1: e.y, x2: s.x, y2: s.y, hw: 22, from: -s.t, to: 5 - s.t, damage: s.attack.damage });
    }
    for (let i = 1; i < s.points.length; i += 1) {
      const [a, b] = [s.points[i - 1], s.points[i]];
      if (!trailBurns(b, s.t) && s.t > b.at + 1) continue;
      out.push({ kind: 'segment', x1: a.x, y1: a.y, x2: b.x, y2: b.y, hw: 13, from: Math.max(0, b.at + 0.4 - s.t), to: b.at + 3.6 - s.t, damage: s.attack.damage });
    }
  },
  magma_tortie: (s, e, _w, out) => {
    out.push({ kind: 'blast', x: e.x, y: e.y, r: BOILER_RADIUS, at: Math.max(0.01, -s.t), damage: s.attack.damage * 1.4 });
  },
  magma_caracal: (s, _e, _w, out) => {
    if (s.t < 0) return;
    for (const j of snakeJoints(s)) out.push({ kind: 'body', x: j.x, y: j.y, vx: 0, vy: 0, r: 11, damage: s.attack.damage });
    // It follows your own path, so where it goes next is known.
    for (let i = 0; i < s.points.length; i += 4) {
      const at = s.points[i].at + SNAKE_DELAY - s.t;
      if (at > 0) out.push({ kind: 'blast', x: s.points[i].x, y: s.points[i].y, r: 12, at, damage: s.attack.damage });
    }
  },
  hell_gargoyle: (s, e, w, out) => {
    if (s.t < -0.55 || (s.t > 0 && e.vy === 0)) return;
    out.push({
      kind: 'segment', x1: s.x, y1: e.y, x2: s.x, y2: w.arenaBounds.maxY, hw: STONE_HALF_WIDTH,
      from: Math.max(0, -s.t), to: Math.max(0, -s.t) + 0.6, damage: s.attack.damage * 1.3,
    });
  },
  hell_warlock: (s, _e, _w, out) => {
    if (s.t >= 2 && s.meter === 0) out.push({ kind: 'blast', x: s.x, y: s.y, r: CURSE_RADIUS, at: Math.max(0.01, 2.6 - s.t), damage: s.attack.damage * 1.4 });
  },
  void_sphynx: (s, _e, _w, out) => {
    if (s.t < 0) return;
    for (const p of hangingShots(s)) {
      out.push({ kind: 'body', x: p.x, y: p.y, vx: 0, vy: 0, r: 7, damage: s.attack.damage });
      if (s.t < 1.05) continue;
      out.push({
        kind: 'segment', x1: p.x, y1: p.y, x2: p.x + Math.cos(p.at) * 900, y2: p.y + Math.sin(p.at) * 900,
        hw: 8, from: 1.5 - s.t, to: 2.5 - s.t, damage: s.attack.damage,
      });
    }
  },
  light_bastion_shorthair: (s, e, _w, out) => {
    for (let ahead = 0; ahead < 1; ahead += 0.1) {
      const at = shieldAt(e, s, s.t + ahead);
      if (s.t + ahead < 0) continue;
      out.push({ kind: 'blast', x: at.x, y: at.y, r: THROWN_SHIELD_RADIUS, at: ahead + 0.01, damage: s.attack.damage * 1.2 });
    }
  },
  void_eclipse: (s, _e, w, out) => {
    if (s.meter > 0) return;
    // This beat and the next one: which moons are full, and how far they get.
    const now = Math.max(0, s.t);
    for (const beat of [0, 1]) {
      const start = beat === 0 ? now : (Math.floor(now / TRANSIT_SWAP_SEC) + 1) * TRANSIT_SWAP_SEC;
      const end = (Math.floor(start / TRANSIT_SWAP_SEC + 1e-6) + 1) * TRANSIT_SWAP_SEC;
      for (const m of transitMoons(w, s, start + 1e-6)) {
        if (!m.full) continue;
        out.push({
          kind: 'segment', x1: m.x, y1: m.y, x2: m.x, y2: m.y, vy: s.side * TRANSIT_SPEED,
          // The pilot pads every shape by its wings; without this no gap would look open.
          hw: TRANSIT_RADIUS - 12, from: start - s.t, to: end - s.t, damage: s.attack.damage,
        });
      }
    }
  },
  void_tuxedo: (s, e, _w, out) => {
    if (s.t < -FENCING_MARK_SEC || s.t > 0) return;
    out.push({
      kind: 'ring', x: e.x, y: e.y, r0: (FENCING_NEAR + FENCING_FAR) / 2, speed: 0, maxR: FENCING_FAR,
      half: (FENCING_FAR - FENCING_NEAR) / 2 - 4, from: -s.t, to: -s.t + 0.05,
      gaps: [], gapHalf: 0, gapSpin: 0, safeR: 0, damage: s.attack.damage,
    });
  },
  light_oracle_birman: (s, e, _w, out) => {
    out.push({
      kind: 'outside',
      zone: {
        ownerEnemyId: e.id, kind: 'ring', x: s.x, y: s.y, radius: HAVEN_RADIUS, sectorAngle: 0, sectorHalfAngle: 0,
        rotationSpeed: 0, innerExclusionRadius: 0, age: 0, telegraphSec: 0, duration: 0, pulseInterval: 1, pulseAccum: 0,
        damage: s.attack.damage, accuracy: 100,
      },
      from: Math.max(0, -s.t),
      to: Math.max(0, -s.t) + 0.05,
      damage: s.attack.damage * 1.4,
    });
  },
  light_seraph_ragdoll: (s, e, _w, out) => {
    const next = [0.75, 1.55, 2.35].find((v) => v > s.t);
    if (next === undefined || next - s.t > 0.32) return;
    out.push({
      kind: 'segment', x1: e.x, y1: e.y, x2: e.x + Math.cos(s.angle) * 1300, y2: e.y + Math.sin(s.angle) * 1300,
      hw: 20, from: next - s.t, to: next - s.t + 1, damage: s.attack.damage,
    });
  },
  eldritch_mawcat: (s, _e, _w, out) => {
    for (const jaw of s.points) {
      out.push({
        kind: 'segment', x1: jaw.x, y1: jaw.y, x2: jaw.x + 1, y2: jaw.y, hw: JAW_BITES,
        from: Math.max(0, Math.min(jaw.at, Math.max(s.t, JAW_OPENS_SEC) + 0.34) - s.t), to: 6, damage: s.attack.damage,
      });
    }
  },
  void_maine_coon: (s, e, _w, out) => {
    const spin = (470 * s.side) / s.meter;
    for (let ahead = 0; ahead < 1; ahead += 0.1) {
      if (s.t + ahead < 0) continue;
      const a = s.angle + spin * ahead;
      out.push({ kind: 'blast', x: e.x + Math.cos(a) * s.meter, y: e.y + Math.sin(a) * s.meter, r: ANCHOR_RADIUS, at: ahead + 0.01, damage: s.attack.damage * 1.3 });
    }
  },
  eldritch_ocular: (s, e, _w, out) => {
    // Being seen is not a hit, so it only leans away from the light.
    for (const off of [-0.1, 0, 0.1]) {
      const a = s.angle + off;
      out.push({
        kind: 'segment', x1: e.x, y1: e.y, x2: e.x + Math.cos(a) * SEARCHLIGHT_LENGTH, y2: e.y + Math.sin(a) * SEARCHLIGHT_LENGTH,
        hw: 24, from: Math.max(0, -s.t), to: 1.2, damage: 2,
      });
    }
  },
  vault_munchkin: (s, _e, w, out) => {
    if (s.meter !== 0) return;
    for (let ahead = 0; ahead < 1.05; ahead += 0.08) {
      const tFuture = s.t + ahead;
      if (tFuture < 0) continue;
      const pos = coinRollPos(w, s.angle, tFuture);
      if (pos.finished) break;
      out.push({
        kind: 'blast',
        x: pos.x,
        y: pos.y,
        r: COIN_ROLL_RADIUS,
        at: ahead + 0.01,
        damage: s.attack.damage,
      });
    }
  },
  vault_persian: (s, _e, _w, out) => {
    const shutsIn = Math.max(0.01, LOCKIN_OPEN_SEC - s.t);
    out.push({
      kind: 'box',
      x: s.x,
      y: s.y,
      hw: LOCKIN_HALF,
      hh: LOCKIN_HALF,
      at: shutsIn,
      damage: s.attack.damage,
    });
    if (s.meter === 0) {
      const wallFrom = Math.max(0, -s.t);
      for (const seg of lockInWalls(s)) {
        out.push({
          kind: 'segment',
          x1: seg.a.x,
          y1: seg.a.y,
          x2: seg.b.x,
          y2: seg.b.y,
          hw: LOCKIN_WALL_HW + 2,
          from: wallFrom,
          to: shutsIn,
          damage: s.attack.damage * 0.6,
        });
      }
    }
  },
  vault_korat: (s, _e, _w, out) => {
    if (s.points.length > 0) return;
    const { left, right, endOffset } = balanceBeamAngles(s);
    const swingEnd = BALANCE_SWING_SEC - s.t;
    const holdEnd = BALANCE_SWING_SEC + BALANCE_HOLD_SEC - s.t;
    if (swingEnd > 0) {
      const from = Math.max(0, -s.t);
      out.push({
        kind: 'sweep',
        x: s.x,
        y: s.y,
        a0: left,
        a1: s.angle - endOffset,
        length: BALANCE_BEAM_LEN,
        hw: BALANCE_BEAM_HW,
        from,
        to: swingEnd,
        damage: s.attack.damage,
      });
      out.push({
        kind: 'sweep',
        x: s.x,
        y: s.y,
        a0: right,
        a1: s.angle + endOffset,
        length: BALANCE_BEAM_LEN,
        hw: BALANCE_BEAM_HW,
        from,
        to: swingEnd,
        damage: s.attack.damage,
      });
    }
    if (holdEnd > Math.max(0, swingEnd)) {
      const from = Math.max(0, swingEnd);
      for (const a of [s.angle - endOffset, s.angle + endOffset]) {
        out.push({
          kind: 'segment',
          x1: s.x,
          y1: s.y,
          x2: s.x + Math.cos(a) * BALANCE_BEAM_LEN,
          y2: s.y + Math.sin(a) * BALANCE_BEAM_LEN,
          hw: BALANCE_BEAM_HW,
          from,
          to: holdEnd,
          damage: s.attack.damage,
        });
      }
    }
  },
  card_partner: (s, _e, _w, out) => {
    // Hot Chip: warn about the currently locked bounce landing ring.
    const target = s.points[Math.min(s.points.length - 1, s.meter)];
    if (!target) return;
    const at = Math.max(0.01, target.at - s.t);
    out.push({ kind: 'blast', x: target.x, y: target.y, r: HOT_CHIP_RADIUS, at, damage: s.attack.damage });
  },
  card_bouncer: (s, e, w, out) => {
    // Shown the Door: if current position would be shoved into the edge, push pilot away from that edge.
    if (s.t >= 0) return;
    const land = shownTheDoorLanding(w, e.x, e.y);
    if (!land.hitsEdge) return;
    out.push({
      kind: 'blast',
      x: land.x,
      y: land.y,
      r: 220,
      at: Math.max(0.05, -s.t),
      damage: s.attack.damage,
    });
  },
  card_dealer: (s, _e, _w, out) => {
    // Switch Seats: once swapped, get out of the 80px burst ring at the landing spot immediately.
    if (s.meter !== 1) return;
    const at = Math.max(0.01, SWITCH_BURST_DELAY - s.t);
    out.push({ kind: 'blast', x: s.x, y: s.y, r: SWITCH_BURST_RADIUS, at, damage: s.attack.damage });
  },
};

export function readTrick(w: EngineWorldState, out: Threat[]): void {
  const s = w.trick;
  const e = s && w.enemies.find((cat) => cat.id === s.ownerId);
  if (s && e) TRICK_READERS[s.kind]?.(s, e, w, out);
}
