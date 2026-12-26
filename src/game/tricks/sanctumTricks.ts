import type { Trick } from './trickTypes';
import { angleTo, clamp, disc, distance, flyTo, inArena, line, lineTouches, ring, TURN, touches } from './trickKit';

/** Imp: opens two rifts and steps out of the one that flares. */
export const impTrick: Trick = {
  color: '#EF4444',
  warn: 1.05,
  lasts: 0.6,
  begin: ({ w, e, s }) => {
    const across = angleTo(e, w.player) + Math.PI / 2;
    const rift = (side: number) => ({
      ...inArena(w, w.player.x + Math.cos(across) * 215 * side, w.player.y + Math.sin(across) * 215 * side, 45),
      at: 0,
    });
    s.points = [rift(1), rift(-1)];
    s.side = Math.random() < 0.5 ? 1 : -1;
  },
  step: ({ w, e, s, hits, shoot }) => {
    e.vx = 0;
    e.vy = 0;
    if (s.t < 0) {
      e.angle = angleTo(e, w.player);
      return;
    }
    if (hits(0)) {
      const real = s.points[s.side === 1 ? 0 : 1];
      // Never on top of you.
      const away = distance(real, w.player) < 110 ? s.points[s.side === 1 ? 1 : 0] : real;
      e.x = away.x;
      e.y = away.y;
      s.angle = angleTo(e, w.player);
    }
    e.angle = s.angle;
    if (hits(0.22)) {
      e.recoilTimer = 0.16;
      for (const off of [-0.44, -0.22, 0, 0.22, 0.44]) shoot(e.x, e.y, s.angle + off, 265, 'hell_ember');
    }
  },
  draw: (ctx, { s }) => {
    const open = clamp((s.t + impTrick.warn) / 0.3, 0, 1) * clamp((0.6 - s.t) / 0.4, 0, 1);
    s.points.forEach((p, i) => {
      const real = (i === 0) === (s.side === 1);
      const flares = real && s.t > -0.6 && s.t < 0;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(s.t * (i === 0 ? 3 : -3));
      ctx.scale(1, 0.62);
      disc(ctx, 0, 0, 34 * open, '#1C0A0A', 0.9);
      ring(ctx, 0, 0, 34 * open, impTrick.color, 4, 0.95, [20, 8]);
      ctx.restore();
      if (flares) {
        disc(ctx, p.x, p.y, 17 * open + Math.sin(s.t * 40) * 3, '#FEF08A', 0.95);
        ring(ctx, p.x, p.y, 48 * open, '#FEF08A', 3.5, 0.9);
      }
    });
  },
};

export const STONE_HALF_WIDTH = 30;

/** Gargoyle: turns to stone above you and drops down the whole column. */
export const gargoyleTrick: Trick = {
  color: '#E7E5E4',
  warn: 1.25,
  lasts: 1.3,
  begin: ({ w, s }) => {
    s.x = w.player.x;
  },
  step: ({ w, e, s, dt, hits, hurt }) => {
    const b = w.arenaBounds;
    const top = b.minY + 46;
    const floor = b.maxY - 50;
    e.angle = Math.PI / 2;
    if (s.t < 0) {
      // The column is set for the last half second.
      if (s.t < -0.55) s.x = inArena(w, w.player.x, 0, 46).x;
      flyTo(e, s.x, top, 900, dt);
      return;
    }
    if (hits(0)) s.y = e.y;
    if (e.y < floor) {
      const from = { x: e.x, y: e.y };
      flyTo(e, s.x, floor, 1150, dt);
      if (lineTouches(w, from, e, STONE_HALF_WIDTH - 8)) hurt(1.3);
    } else {
      e.vx = 0;
      e.vy = 0;
    }
  },
  draw: (ctx, { w, e, s }) => {
    const b = w.arenaBounds;
    const top = { x: s.x, y: Math.max(b.minY, e.y) };
    const bottom = { x: s.x, y: b.maxY };
    if (s.t < 0) {
      const set = s.t > -0.55;
      line(ctx, top, bottom, gargoyleTrick.color, STONE_HALF_WIDTH * 2, set ? 0.26 : 0.12);
      for (const side of [-1, 1]) {
        const x = s.x + side * STONE_HALF_WIDTH;
        line(ctx, { x, y: top.y }, { x, y: bottom.y }, gargoyleTrick.color, set ? 3.5 : 2, set ? 0.95 : 0.5, set ? [] : [10, 10]);
      }
    } else if (e.vy !== 0) {
      line(ctx, { x: s.x, y: s.y }, e, gargoyleTrick.color, 30, 0.3);
    }
    if (s.t > -0.55) {
      disc(ctx, e.x, e.y, e.radius + 5, '#A8A29E', 0.42);
      ring(ctx, e.x, e.y, e.radius + 5, '#F5F5F4', 3);
    }
  },
};

export const CURSE_RADIUS = 105;
const CURSE_RIDES_SEC = 2;
/** Share of a cat's hull the curse takes when you leave it among them. */
const CURSE_VS_CATS = 0.45;

/** Warlock: marks you. The mark drops where you are and blows up, cats included. */
export const warlockTrick: Trick = {
  color: '#DC2626',
  warn: 0.7,
  lasts: CURSE_RIDES_SEC + 0.65,
  step: ({ w, e, s, hits, hurt, hurtCats }) => {
    if (s.t < 0) {
      e.angle = angleTo(e, w.player);
      return;
    }
    s.free = true;
    if (s.t < CURSE_RIDES_SEC) {
      s.x = w.player.x;
      s.y = w.player.y;
    }
    if (hits(CURSE_RIDES_SEC + 0.6)) {
      if (touches(w, s.x, s.y, CURSE_RADIUS)) hurt(1.4);
      hurtCats(s.x, s.y, CURSE_RADIUS, CURSE_VS_CATS);
      s.meter = 1;
    }
  },
  draw: (ctx, { w, e, s }) => {
    if (s.t < 0) {
      line(ctx, e, w.player, warlockTrick.color, 2.5, 0.7, [4, 9]);
      ring(ctx, w.player.x, w.player.y, 40 - s.t * 70, warlockTrick.color, 3, 0.8, [14, 8]);
      return;
    }
    if (s.meter === 1) return;
    const dropped = s.t >= CURSE_RIDES_SEC;
    const left = clamp(1 - s.t / CURSE_RIDES_SEC, 0, 1);
    disc(ctx, s.x, s.y, CURSE_RADIUS, warlockTrick.color, dropped ? 0.34 : 0.08);
    ring(ctx, s.x, s.y, CURSE_RADIUS, warlockTrick.color, dropped ? 5 : 2.5, 0.95, dropped ? [] : [12, 9]);
    // Five candles burn down one by one while you carry it.
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i / 5) * TURN;
      const lit = dropped || i / 5 < left;
      disc(ctx, s.x + Math.cos(a) * 42, s.y + Math.sin(a) * 42, 6, '#1C1917');
      disc(ctx, s.x + Math.cos(a) * 42, s.y + Math.sin(a) * 42, 4.5, lit ? '#FEF08A' : '#57534E');
    }
  },
};
