import type { Trick } from './trickTypes';
import { angleTo, clamp, dart, distance, edgeHit, flyTo, inArena, line, lineTouches, ring, shotDot, touches } from './trickKit';

/** Tabby: flies past you, turns, and fires from behind. */
export const tabbyTrick: Trick = {
  color: '#F59E0B',
  warn: 0.5,
  lasts: 1.9,
  begin: ({ w, e, s }) => {
    s.angle = angleTo(e, w.player);
    // Wide enough to miss you, and on the roomier side.
    const spot = (side: number) => {
      const x = w.player.x + Math.cos(s.angle) * 210 - Math.sin(s.angle) * 95 * side;
      const y = w.player.y + Math.sin(s.angle) * 210 + Math.cos(s.angle) * 95 * side;
      return inArena(w, x, y, 56);
    };
    const [left, right] = [spot(-1), spot(1)];
    s.side = distance(right, w.player) >= distance(left, w.player) ? 1 : -1;
    const goal = s.side === 1 ? right : left;
    s.x = goal.x;
    s.y = goal.y;
    s.points = [{ x: e.x, y: e.y, at: 0 }];
  },
  step: ({ w, e, s, dt, hits, shoot }) => {
    if (s.t < 0) return;
    const path = distance(s.points[0], s);
    if (s.t < 0.85) {
      flyTo(e, s.x, s.y, path / 0.8, dt);
      e.angle = s.angle;
      return;
    }
    e.vx = 0;
    e.vy = 0;
    e.angle = angleTo(e, w.player);
    if (hits(1.25) || hits(1.55)) {
      e.recoilTimer = 0.14;
      for (const off of [-0.16, 0, 0.16]) shoot(e.x, e.y, e.angle + off, 235, 'crimson_orb');
    }
  },
  draw: (ctx, { w, e, s }) => {
    if (s.t < 0.85) line(ctx, e, s, tabbyTrick.color, 2.5, 0.65, [10, 9]);
    if (s.t < 0.85) ring(ctx, s.x, s.y, 16, tabbyTrick.color, 2.5, 0.8);
    else if (s.t < 1.25) line(ctx, e, w.player, tabbyTrick.color, 2, 0.5, [4, 8]);
  },
};

export const ROPE_HALF = 140;

/** Calico: a rope between two yarn balls drifts at you. Go around it. */
export const calicoTrick: Trick = {
  color: '#FBBF24',
  warn: 0.75,
  lasts: 3.6,
  begin: ({ w, e, s }) => {
    s.angle = angleTo(e, w.player);
    const lead = Math.min(170, distance(e, w.player) * 0.6);
    s.x = w.player.x - Math.cos(s.angle) * lead;
    s.y = w.player.y - Math.sin(s.angle) * lead;
  },
  step: ({ w, e, s, dt, hurt }) => {
    e.angle = s.angle;
    if (s.t < 0) return;
    s.free = true;
    s.x += Math.cos(s.angle) * 95 * dt;
    s.y += Math.sin(s.angle) * 95 * dt;
    const [a, b] = ropeEnds(s);
    if (touches(w, a.x, a.y, 15) || touches(w, b.x, b.y, 15) || lineTouches(w, a, b, 4)) hurt();
  },
  draw: (ctx, { e, s }) => {
    const out = clamp(1 + s.t / calicoTrick.warn, 0, 1);
    const [a, b] = ropeEnds(s).map((end) => ({ x: e.x + (end.x - e.x) * out, y: e.y + (end.y - e.y) * out }));
    if (s.t < 0) {
      line(ctx, ...ropeEnds(s), calicoTrick.color, 2, 0.5, [8, 8]);
    } else {
      line(ctx, a, b, '#1C1917', 8);
      line(ctx, a, b, calicoTrick.color, 4.5);
      line(ctx, a, b, '#FFFBEB', 1.6, 0.9, [5, 9]);
    }
    shotDot(ctx, a.x, a.y, 14, calicoTrick.color);
    shotDot(ctx, b.x, b.y, 14, calicoTrick.color);
  },
};

function ropeEnds(s: { x: number; y: number; angle: number }) {
  const dx = -Math.sin(s.angle) * ROPE_HALF;
  const dy = Math.cos(s.angle) * ROPE_HALF;
  return [
    { x: s.x + dx, y: s.y + dy },
    { x: s.x - dx, y: s.y - dy },
  ] as const;
}

const NEEDLE_SPEED = 400;
const NEEDLE_STUCK_SEC = 0.95;

/** Siamese: needles stick in the edge of the sky, glint, and fly back the way they came. */
export const siameseTrick: Trick = {
  color: '#F472B6',
  warn: 0.55,
  lasts: 6,
  begin: ({ w, e, s }) => {
    s.angle = angleTo(e, w.player);
    s.x = e.x;
    s.y = e.y;
  },
  step: ({ w, e, s, hits, shoot }) => {
    e.angle = s.angle;
    if (s.t < 0) return;
    if (s.points.length === 0) {
      s.x = e.x;
      s.y = e.y;
      e.recoilTimer = 0.18;
      for (const off of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const wall = edgeHit(w, s.x, s.y, s.angle + off);
        const flight = wall.dist / (NEEDLE_SPEED * 1.15);
        shoot(s.x, s.y, s.angle + off, NEEDLE_SPEED, 'magenta_needle', flight);
        s.points.push({ x: wall.x, y: wall.y, at: flight });
      }
      s.meter = Math.max(...s.points.map((p) => p.at)) + NEEDLE_STUCK_SEC;
    }
    s.free = true;
    if (hits(s.meter)) {
      for (const p of s.points) shoot(p.x, p.y, angleTo(p, s), 330, 'magenta_needle', 4);
      s.done = true;
    }
  },
  draw: (ctx, { e, s }) => {
    if (s.t < 0) {
      for (const off of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const a = s.angle + off;
        line(ctx, e, { x: e.x + Math.cos(a) * 150, y: e.y + Math.sin(a) * 150 }, siameseTrick.color, 2, 0.6, [6, 7]);
      }
      return;
    }
    const glint = s.t > s.meter - 0.6;
    for (const p of s.points) {
      if (s.t < p.at) continue;
      const back = angleTo(p, s);
      if (glint) line(ctx, p, s, siameseTrick.color, 2, 0.55, [12, 8]);
      dart(ctx, p.x, p.y, glint ? back : back + Math.PI, 26, glint ? '#FFFBEB' : siameseTrick.color);
      if (glint) ring(ctx, p.x, p.y, 10 + (s.meter - s.t) * 30, '#FFFBEB', 2, 0.9);
    }
  },
};
