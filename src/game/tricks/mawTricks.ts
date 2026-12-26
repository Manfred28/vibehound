import type { Trick } from './trickTypes';
import { angleTo, clamp, disc, distance, inArena, line, ring, touches, TURN } from './trickKit';

/** A jaw snaps when you come this near, and bites this wide. */
export const JAW_NOTICES = 70;
export const JAW_BITES = 48;
export const JAW_OPENS_SEC = 0.9;
export const JAW_SNAP_SEC = 0.34;

/** Maw-Lynx: leaves open jaws in the air. `at` is when a jaw bites, once it has noticed you. */
export const mawLynxTrick: Trick = {
  color: '#5EEAD4',
  warn: 0.5,
  lasts: 5.4,
  begin: ({ w, e, s }) => {
    const toward = angleTo(w.player, e);
    s.points = [0, 1, 2].map((i) => ({
      ...inArena(w, w.player.x + Math.cos(toward + (i / 3) * TURN) * 165, w.player.y + Math.sin(toward + (i / 3) * TURN) * 165, 45),
      at: Infinity,
    }));
  },
  step: ({ w, e, s, hurt }) => {
    if (s.t < 0) {
      e.angle = angleTo(e, w.player);
      return;
    }
    s.free = true;
    if (s.t < JAW_OPENS_SEC) return;
    for (const jaw of s.points) {
      if (jaw.at === Infinity && touches(w, jaw.x, jaw.y, JAW_NOTICES)) jaw.at = s.t + JAW_SNAP_SEC;
      if (s.t >= jaw.at && touches(w, jaw.x, jaw.y, JAW_BITES)) hurt(1.2);
    }
    s.points = s.points.filter((jaw) => s.t < jaw.at);
    if (s.points.length === 0) s.done = true;
  },
  draw: (ctx, { e, s }) => {
    for (const jaw of s.points) {
      const grown = clamp((s.t + mawLynxTrick.warn) / (mawLynxTrick.warn + JAW_OPENS_SEC), 0, 1);
      if (s.t < 0) line(ctx, e, jaw, mawLynxTrick.color, 2, 0.45, [4, 9]);
      const ready = s.t >= JAW_OPENS_SEC;
      const shut = jaw.at === Infinity ? 0 : clamp(1 - (jaw.at - s.t) / JAW_SNAP_SEC, 0, 1);
      ring(ctx, jaw.x, jaw.y, JAW_NOTICES, mawLynxTrick.color, 2, ready ? 0.6 : 0.3, [5, 8]);
      if (shut > 0) disc(ctx, jaw.x, jaw.y, JAW_BITES, '#F87171', 0.3);
      for (const side of [-1, 1]) drawJaw(ctx, jaw.x, jaw.y, side, grown * 36, shut);
    }
  },
};

function drawJaw(ctx: CanvasRenderingContext2D, x: number, y: number, side: number, r: number, shut: number): void {
  ctx.save();
  ctx.translate(x, y + side * (1 - shut) * 15);
  ctx.scale(1, side);
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.quadraticCurveTo(0, r * 1.15, r, 0);
  for (let tooth = 5; tooth >= 0; tooth -= 1) {
    const left = -r + (tooth / 6) * r * 2;
    ctx.lineTo(left + r / 6, -9);
    ctx.lineTo(left, 0);
  }
  ctx.closePath();
  ctx.fillStyle = '#0F3D3A';
  ctx.strokeStyle = mawLynxTrick.color;
  ctx.lineWidth = 3;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export const ANCHOR_RADIUS = 22;
const ANCHOR_SPEED = 470;
const ANCHOR_REACH = 330;

/** Maine Coon: swings its anchor round itself, wider each time. `meter` is the length of the chain. */
export const maineCoonTrick: Trick = {
  color: '#94A3B8',
  warn: 0.7,
  lasts: 4.4,
  begin: ({ w, e, s }) => {
    s.angle = angleTo(e, w.player) + Math.PI;
    s.side = Math.random() < 0.5 ? 1 : -1;
    s.meter = 70;
  },
  step: ({ w, e, s, dt, hurt }) => {
    e.vx = 0;
    e.vy = 0;
    if (s.t >= 0) {
      s.meter = 70 + (ANCHOR_REACH - 70) * clamp(s.t / 3.6, 0, 1);
      s.angle += ((ANCHOR_SPEED * s.side) / s.meter) * dt;
    }
    s.x = e.x + Math.cos(s.angle) * s.meter;
    s.y = e.y + Math.sin(s.angle) * s.meter;
    if (s.t >= 0 && touches(w, s.x, s.y, ANCHOR_RADIUS)) hurt(1.3);
  },
  draw: (ctx, { e, s }) => {
    ring(ctx, e.x, e.y, ANCHOR_REACH, maineCoonTrick.color, 2, 0.35, [6, 12]);
    // A short arc ahead shows which way it turns.
    ctx.save();
    ctx.strokeStyle = '#FDE68A';
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.arc(e.x, e.y, s.meter, s.angle, s.angle + (150 / s.meter) * s.side, s.side < 0);
    ctx.stroke();
    ctx.restore();
    line(ctx, e, s, '#1C1917', 7);
    line(ctx, e, s, maineCoonTrick.color, 4, 1, [9, 6]);
    disc(ctx, s.x, s.y, ANCHOR_RADIUS + 2, '#1C1917');
    disc(ctx, s.x, s.y, ANCHOR_RADIUS, '#475569');
    ring(ctx, s.x, s.y, ANCHOR_RADIUS - 3, '#E2E8F0', 4);
    disc(ctx, s.x, s.y, 7, '#FDE68A');
  },
};

export const SEARCHLIGHT_HALF = 0.15;
export const SEARCHLIGHT_LENGTH = 1100;
/** Seconds in the light before it fires. */
const SEEN_SEC = 0.65;

/** Ocular: a searchlight looks for you. `meter` is how long it has had you. */
export const ocularTrick: Trick = {
  color: '#FDE68A',
  warn: 0.6,
  lasts: 4.6,
  begin: ({ w, e, s }) => {
    s.side = Math.random() < 0.5 ? 1 : -1;
    s.angle = angleTo(e, w.player) + 0.7 * s.side;
  },
  step: ({ w, e, s, dt, shoot }) => {
    e.vx = 0;
    e.vy = 0;
    e.angle = s.angle;
    if (s.t < 0) return;
    const off = Math.atan2(Math.sin(angleTo(e, w.player) - s.angle), Math.cos(angleTo(e, w.player) - s.angle));
    s.angle += clamp(off, -0.62 * dt, 0.62 * dt);
    const seen = Math.abs(off) < SEARCHLIGHT_HALF && distance(e, w.player) < SEARCHLIGHT_LENGTH;
    s.meter = seen ? s.meter + dt : Math.max(0, s.meter - dt * 1.5);
    if (s.meter >= SEEN_SEC) {
      s.meter = 0;
      e.recoilTimer = 0.18;
      const aim = angleTo(e, w.player);
      for (const spread of [-0.07, 0.07]) shoot(e.x, e.y, aim + spread, 430, 'void_lance', 4);
    }
  },
  draw: (ctx, { e, s }) => {
    const on = s.t < 0 ? 0.35 : 1;
    const heat = clamp(s.meter / SEEN_SEC, 0, 1);
    ctx.save();
    ctx.translate(e.x, e.y);
    const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, SEARCHLIGHT_LENGTH);
    glow.addColorStop(0, heat > 0 ? '#FCA5A5' : ocularTrick.color);
    glow.addColorStop(1, 'rgba(253, 230, 138, 0.25)');
    ctx.fillStyle = glow;
    ctx.globalAlpha = (0.24 + heat * 0.3) * on;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, SEARCHLIGHT_LENGTH, s.angle - SEARCHLIGHT_HALF, s.angle + SEARCHLIGHT_HALF);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    for (const side of [-1, 1]) {
      const a = s.angle + side * SEARCHLIGHT_HALF;
      line(ctx, e, { x: e.x + Math.cos(a) * SEARCHLIGHT_LENGTH, y: e.y + Math.sin(a) * SEARCHLIGHT_LENGTH }, heat > 0 ? '#F87171' : ocularTrick.color, 2, 0.7 * on);
    }
    ring(ctx, e.x, e.y, e.radius + 14, '#F87171', 4 * heat, heat);
  },
};
