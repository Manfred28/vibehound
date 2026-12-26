import type { Trick, TrickPoint } from './trickTypes';
import { angleTo, clamp, dart, disc, distance, flyTo, inArena, line, ring, shotDot, touches, TURN } from './trickKit';

const HANG_AT = 0.55;
const HANG_TURN_AT = 1.05;
const HANG_FLY_AT = 1.5;

/** Sphynx: its shots stop in mid-air, turn to face you, then fly. Move once they have turned. */
export const sphynxTrick: Trick = {
  color: '#A78BFA',
  warn: 0.5,
  lasts: HANG_FLY_AT + 0.05,
  begin: ({ w, e, s }) => {
    s.angle = angleTo(e, w.player);
  },
  step: ({ w, e, s, hits, hurt, shoot }) => {
    if (s.t < 0) {
      e.angle = s.angle;
      return;
    }
    if (hits(0)) {
      s.x = e.x;
      s.y = e.y;
      e.recoilTimer = 0.16;
      s.points = [-0.8, -0.4, 0, 0.4, 0.8].map((off) => ({
        ...inArena(w, s.x + Math.cos(s.angle + off) * 175, s.y + Math.sin(s.angle + off) * 175, 20),
        at: 0,
      }));
    }
    s.free = true;
    if (hits(HANG_TURN_AT)) for (const p of s.points) p.at = angleTo(p, w.player);
    if (hits(HANG_FLY_AT)) {
      for (const p of s.points) shoot(p.x, p.y, p.at, 390, 'void_shard', 4);
      s.done = true;
      return;
    }
    if (hangingShots(s).some((p) => touches(w, p.x, p.y, 7))) hurt();
  },
  draw: (ctx, { e, s }) => {
    if (s.t < 0) {
      for (const off of [-0.8, -0.4, 0, 0.4, 0.8]) {
        ring(ctx, e.x + Math.cos(s.angle + off) * 175, e.y + Math.sin(s.angle + off) * 175, 9, sphynxTrick.color, 2.5, 0.75, [5, 4]);
      }
      return;
    }
    const turned = s.t >= HANG_TURN_AT;
    for (const p of hangingShots(s)) {
      if (turned) line(ctx, p, { x: p.x + Math.cos(p.at) * 700, y: p.y + Math.sin(p.at) * 700 }, sphynxTrick.color, 2, 0.5, [12, 9]);
      if (turned) dart(ctx, p.x, p.y, p.at, 26, '#FDE68A');
      else shotDot(ctx, p.x, p.y, 8, sphynxTrick.color);
    }
  },
};

export function hangingShots(s: { t: number; x: number; y: number; points: TrickPoint[] }): TrickPoint[] {
  const out = clamp(s.t / HANG_AT, 0, 1);
  const eased = 1 - (1 - out) * (1 - out);
  return s.points.map((p) => ({ x: s.x + (p.x - s.x) * eased, y: s.y + (p.y - s.y) * eased, at: p.at }));
}

export const SHIELD_FLIGHT_SEC = 1.9;
export const THROWN_SHIELD_RADIUS = 27;

/** Bastion: throws its shield in a wide loop. Until it is back, its front is open. */
export const bastionTrick: Trick = {
  color: '#FBBF24',
  warn: 0.6,
  lasts: SHIELD_FLIGHT_SEC,
  begin: ({ w, e, s }) => {
    s.angle = angleTo(e, w.player);
    s.side = Math.random() < 0.5 ? 1 : -1;
    // The far end of the loop is where you are now.
    s.meter = clamp(distance(e, w.player), 200, 560);
  },
  step: ({ w, e, s, hits, hurt }) => {
    e.angle = s.angle;
    e.vx = 0;
    e.vy = 0;
    if (hits(0)) e.recoilTimer = 0.18;
    if (s.t < 0) return;
    const at = shieldAt(e, s, s.t);
    s.x = at.x;
    s.y = at.y;
    if (touches(w, at.x, at.y, THROWN_SHIELD_RADIUS)) hurt(1.2);
  },
  draw: (ctx, { e, s }) => {
    // The loop it will fly, there and back.
    const from = Math.max(0, s.t);
    for (let i = 0; i < 22; i += 1) {
      const t = (i / 22) * SHIELD_FLIGHT_SEC;
      if (t < from) continue;
      const p = shieldAt(e, s, t);
      disc(ctx, p.x, p.y, 3, bastionTrick.color, 0.7);
    }
    if (s.t < 0) return;
    disc(ctx, s.x, s.y, THROWN_SHIELD_RADIUS + 2, '#1C1917');
    disc(ctx, s.x, s.y, THROWN_SHIELD_RADIUS, '#B45309');
    ring(ctx, s.x, s.y, THROWN_SHIELD_RADIUS - 5, '#FEF08A', 5);
    for (let i = 0; i < 4; i += 1) {
      const a = s.t * 14 + (i / 4) * TURN;
      line(ctx, s, { x: s.x + Math.cos(a) * 18, y: s.y + Math.sin(a) * 18 }, '#FFFBEB', 3);
    }
  },
};

export function shieldAt(e: { x: number; y: number }, s: { angle: number; side: number; meter: number }, t: number): { x: number; y: number } {
  const f = clamp(t / SHIELD_FLIGHT_SEC, 0, 1);
  const out = Math.sin(f * Math.PI) * s.meter;
  const wide = Math.sin(f * TURN) * 110 * s.side;
  return {
    x: e.x + Math.cos(s.angle) * out - Math.sin(s.angle) * wide,
    y: e.y + Math.sin(s.angle) * out + Math.cos(s.angle) * wide,
  };
}

export const HAVEN_RADIUS = 105;

/** Birman: lights one safe circle, then the whole sky flashes. Get into the circle. */
export const birmanTrick: Trick = {
  color: '#FDE047',
  warn: 2,
  lasts: 0.35,
  begin: ({ w, s }) => {
    // Away from the nearer edge, so it is always reachable.
    const centre = { x: (w.arenaBounds.minX + w.arenaBounds.maxX) / 2, y: (w.arenaBounds.minY + w.arenaBounds.maxY) / 2 };
    const a = angleTo(w.player, centre) + (Math.random() - 0.5) * 2;
    const at = inArena(w, w.player.x + Math.cos(a) * 235, w.player.y + Math.sin(a) * 235, HAVEN_RADIUS);
    s.x = at.x;
    s.y = at.y;
  },
  step: ({ w, e, s, hits, hurt }) => {
    e.angle = angleTo(e, w.player);
    e.vx = 0;
    e.vy = 0;
    if (hits(0) && Math.hypot(w.player.x - s.x, w.player.y - s.y) > HAVEN_RADIUS) hurt(1.4);
  },
  draw: (ctx, { w, s }) => {
    const b = w.arenaBounds;
    const near = clamp(1 + s.t / birmanTrick.warn, 0, 1);
    ctx.save();
    // Everything but the circle.
    ctx.beginPath();
    ctx.rect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
    ctx.arc(s.x, s.y, HAVEN_RADIUS, 0, TURN, true);
    ctx.fillStyle = birmanTrick.color;
    // Fades from gold, never a white flash.
    ctx.globalAlpha = s.t < 0 ? 0.05 + near * near * 0.2 : 0.42 * (1 - s.t / birmanTrick.lasts);
    ctx.fill('evenodd');
    ctx.restore();
    if (s.t >= 0) return;
    // Blue and cool inside, with arrows that point in, so it never reads as a blast.
    disc(ctx, s.x, s.y, HAVEN_RADIUS, '#38BDF8', 0.16);
    ring(ctx, s.x, s.y, HAVEN_RADIUS, '#E0F2FE', 5, 0.95);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TURN;
      const r = HAVEN_RADIUS + 36 - ((w.totalTime * 40) % 20);
      dart(ctx, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, a + Math.PI, 30, '#E0F2FE');
    }
    line(ctx, w.player, s, '#E0F2FE', 2.5, 0.55, [4, 10]);
  },
};

const VOLLEYS = [0.75, 1.55, 2.35];
const AIM_SETS_SEC = 0.32;

/** Choir-Hawk: mirrors you across the sky and fires straight through the middle. */
export const choirHawkTrick: Trick = {
  color: '#FEF08A',
  warn: 0.6,
  lasts: 2.7,
  step: ({ w, e, s, dt, hits, shoot }) => {
    const p = w.player;
    const b = w.arenaBounds;
    let mirror = { x: b.minX + b.maxX - p.x, y: b.minY + b.maxY - p.y };
    if (distance(mirror, p) < 260) {
      const a = angleTo(p, e);
      mirror = { x: p.x + Math.cos(a) * 260, y: p.y + Math.sin(a) * 260 };
    }
    const goal = inArena(w, mirror.x, mirror.y, 50);
    flyTo(e, goal.x, goal.y, s.t < 0 ? 620 : 430, dt);
    const next = VOLLEYS.find((v) => v > s.t);
    if (next === undefined || next - s.t > AIM_SETS_SEC) s.angle = angleTo(e, p);
    e.angle = s.angle;
    if (VOLLEYS.some((v) => hits(v))) {
      e.recoilTimer = 0.14;
      for (const side of [-1, 1]) {
        shoot(e.x - Math.sin(s.angle) * 13 * side, e.y + Math.cos(s.angle) * 13 * side, s.angle, 430, 'prism_lance');
      }
    }
  },
  draw: (ctx, { w, e, s }) => {
    const next = VOLLEYS.find((v) => v > s.t);
    const set = next !== undefined && next - s.t <= AIM_SETS_SEC;
    if (set) {
      const far = { x: e.x + Math.cos(s.angle) * 1300, y: e.y + Math.sin(s.angle) * 1300 };
      line(ctx, e, far, choirHawkTrick.color, 26, 0.18);
      line(ctx, e, far, choirHawkTrick.color, 3, 0.95);
    } else if (next !== undefined) {
      line(ctx, e, w.player, choirHawkTrick.color, 2, 0.5, [3, 10]);
      ring(ctx, w.player.x, w.player.y, 30, choirHawkTrick.color, 2, 0.5, [5, 6]);
    }
    ring(ctx, e.x, e.y, e.radius + 12, choirHawkTrick.color, 2.5, 0.8, [5, 6]);
  },
};
