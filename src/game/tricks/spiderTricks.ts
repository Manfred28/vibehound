import type { Trick } from './trickTypes';
import { angleTo, disc, distance, flyTo, inArena, line, ring, shotDot, touches } from './trickKit';

/** Skitter: starts a lunge, pulls up short, and comes again from the side. */
export const skitterTrick: Trick = {
  color: '#C084FC',
  warn: 0.46,
  lasts: 1.6,
  begin: ({ w, e, s }) => {
    s.angle = angleTo(e, w.player);
    s.side = Math.random() < 0.5 ? 1 : -1;
  },
  step: ({ w, e, s, dt, hits }) => {
    const go = (speed: number, angle: number) => {
      const to = inArena(w, e.x + Math.cos(angle) * 60, e.y + Math.sin(angle) * 60, 30);
      flyTo(e, to.x, to.y, speed, dt);
    };
    e.angle = s.angle;
    if (s.t < 0) return;
    if (s.t < 0.14) go(480, s.angle);
    else if (s.t < 0.52) go(460, angleTo(e, w.player) + (Math.PI / 2) * s.side);
    else if (s.t < 0.9) {
      if (s.t < 0.7) s.angle = angleTo(e, w.player);
      e.vx = 0;
      e.vy = 0;
    } else if (s.t < 1.42) go(560, s.angle);
    if (hits(0.52)) s.angle = angleTo(e, w.player);
  },
  draw: (ctx, { e, s }) => {
    if (s.t < 0.14 || (s.t > 0.52 && s.t < 0.95)) {
      const to = { x: e.x + Math.cos(s.angle) * 300, y: e.y + Math.sin(s.angle) * 300 };
      line(ctx, e, to, skitterTrick.color, 16, 0.22);
      line(ctx, e, to, skitterTrick.color, 2.5, 0.85, [12, 8]);
    }
  },
};

export const LEASH_LENGTH = 130;
const LEASH_SEC = 3;

/** Weaver: a thread sticks to you and pegs you in place. A roll snaps it. `meter` is when it caught. */
export const weaverTrick: Trick = {
  color: '#E9D5FF',
  warn: 0.65,
  lasts: 1.5 + LEASH_SEC,
  begin: ({ w, e, s }) => {
    s.angle = angleTo(e, w.player);
    s.meter = -1;
  },
  step: ({ w, e, s, dt, hits, shoot }) => {
    const p = w.player;
    if (s.t < 0) {
      if (s.t < -0.25) s.angle = angleTo(e, p);
      s.x = e.x;
      s.y = e.y;
      e.angle = s.angle;
      return;
    }
    if (s.meter < 0) {
      s.x += Math.cos(s.angle) * 560 * dt;
      s.y += Math.sin(s.angle) * 560 * dt;
      if (p.dashTimer <= 0 && touches(w, s.x, s.y, 9)) {
        s.meter = s.t;
        s.x = p.x;
        s.y = p.y;
      } else if (s.t > 1.5) s.done = true;
      return;
    }
    if (p.dashTimer > 0 || s.t > s.meter + LEASH_SEC) {
      s.done = true;
      return;
    }
    const pulled = distance(p, s);
    if (pulled > LEASH_LENGTH) {
      p.x = s.x + ((p.x - s.x) / pulled) * LEASH_LENGTH;
      p.y = s.y + ((p.y - s.y) / pulled) * LEASH_LENGTH;
    }
    e.angle = angleTo(e, p);
    if (hits(s.meter + 0.9) || hits(s.meter + 1.9)) {
      e.recoilTimer = 0.16;
      for (const off of [-0.2, 0, 0.2]) shoot(e.x, e.y, e.angle + off, 200, 'silk_bolus');
    }
  },
  draw: (ctx, { w, e, s }) => {
    if (s.t < 0) {
      line(ctx, e, { x: e.x + Math.cos(s.angle) * 420, y: e.y + Math.sin(s.angle) * 420 }, weaverTrick.color, 2, 0.5, [3, 9]);
    } else if (s.meter < 0) {
      line(ctx, e, s, weaverTrick.color, 2, 0.8);
      shotDot(ctx, s.x, s.y, 7, weaverTrick.color);
    } else {
      const left = 1 - (s.t - s.meter) / LEASH_SEC;
      ring(ctx, s.x, s.y, LEASH_LENGTH + 14, weaverTrick.color, 2, 0.35 + left * 0.3, [4, 8]);
      line(ctx, s, w.player, '#1C1917', 4, 0.5);
      line(ctx, s, w.player, weaverTrick.color, 2.2);
      disc(ctx, s.x, s.y, 5, weaverTrick.color);
    }
  },
};

/** Fang: reels itself up out of sight and climbs in from below. */
export const fangTrick: Trick = {
  color: '#E879F9',
  warn: 0.9,
  lasts: 1.9,
  begin: ({ w, s }) => {
    s.x = inArena(w, w.player.x, 0, 80).x;
    s.y = w.arenaBounds.maxY;
  },
  step: ({ w, e, s, dt, hits, shoot }) => {
    const b = w.arenaBounds;
    if (s.t < 0) {
      flyTo(e, e.x, b.minY - 60, 700, dt);
      return;
    }
    if (hits(0)) {
      e.x = s.x;
      e.y = b.maxY + 50;
    }
    if (s.t < 1.35) flyTo(e, s.x, b.maxY - 95, 340, dt);
    else flyTo(e, s.x, b.maxY + 60, 420, dt);
    if (s.t < 0.75) s.angle = angleTo(e, w.player);
    e.angle = s.angle;
    if (hits(1)) {
      e.recoilTimer = 0.2;
      for (const off of [-0.42, -0.21, 0, 0.21, 0.42]) shoot(e.x, e.y, s.angle + off, 290, 'crystal_fang');
    }
    // Back to its perch at the top, where it always hunts from.
    if (s.t > 1.8) {
      e.y = b.minY - 40;
      e.vx = 0;
      e.vy = 0;
      s.done = true;
    }
  },
  draw: (ctx, { w, e, s }) => {
    const bottom = { x: s.x, y: w.arenaBounds.maxY };
    if (s.t < 0) {
      const pulse = 0.5 + 0.5 * Math.sin(s.t * 26);
      line(ctx, bottom, { x: s.x, y: bottom.y - 150 }, fangTrick.color, 2.5, 0.5 + pulse * 0.4);
      ring(ctx, s.x, bottom.y - 8, 26 + pulse * 10, fangTrick.color, 3, 0.9);
      line(ctx, e, { x: e.x, y: w.arenaBounds.minY }, fangTrick.color, 1.5, 0.6);
      return;
    }
    line(ctx, e, bottom, fangTrick.color, 1.8, 0.8);
    if (s.t < 1) line(ctx, e, { x: e.x + Math.cos(s.angle) * 260, y: e.y + Math.sin(s.angle) * 260 }, fangTrick.color, 2, 0.6, [5, 8]);
  },
};
