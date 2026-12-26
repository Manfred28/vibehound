import type { Trick, TrickPoint } from './trickTypes';
import { angleTo, clamp, disc, distance, edgeHit, flyTo, inArena, line, lineTouches, ring, shotDot, touches } from './trickKit';

const TRAIL_LIGHTS_SEC = 0.4;
const TRAIL_BURNS_SEC = 3.2;

/** Lynx: flies a line past you and the line burns. Pick a side early. */
export const lynxTrick: Trick = {
  color: '#F97316',
  warn: 0.6,
  lasts: 1.1 + TRAIL_LIGHTS_SEC + TRAIL_BURNS_SEC,
  begin: ({ w, e, s }) => {
    s.angle = angleTo(e, w.player);
    const wall = edgeHit(w, e.x, e.y, s.angle);
    const goal = inArena(w, wall.x, wall.y, 60);
    s.x = goal.x;
    s.y = goal.y;
    s.points = [{ x: e.x, y: e.y, at: 0 }];
  },
  step: ({ w, e, s, dt, hurt }) => {
    e.angle = s.angle;
    if (s.t < 0) return;
    const last = s.points[s.points.length - 1];
    if (!s.free) {
      flyTo(e, s.x, s.y, 760, dt);
      if (distance(e, last) > 40 || distance(e, s) < 2) s.points.push({ x: e.x, y: e.y, at: s.t });
      if (distance(e, s) < 2 || s.t > 1.6) s.free = true;
    }
    for (let i = 1; i < s.points.length; i += 1) {
      if (trailBurns(s.points[i], s.t) && lineTouches(w, s.points[i - 1], s.points[i], 11)) hurt();
    }
  },
  draw: (ctx, { e, s }) => {
    if (s.t < 0) {
      line(ctx, e, s, lynxTrick.color, 22, 0.16);
      line(ctx, e, s, lynxTrick.color, 2.5, 0.8, [14, 10]);
      return;
    }
    for (let i = 1; i < s.points.length; i += 1) {
      const [a, b] = [s.points[i - 1], s.points[i]];
      if (!trailBurns(b, s.t)) {
        if (s.t < b.at + TRAIL_LIGHTS_SEC) line(ctx, a, b, lynxTrick.color, 4, 0.7, [6, 6]);
        continue;
      }
      const flicker = Math.sin(s.t * 22 + i * 1.7) * 2.5;
      line(ctx, a, b, '#7C2D12', 26, 0.55);
      line(ctx, a, b, lynxTrick.color, 17 + flicker, 0.9);
      line(ctx, a, b, '#FEF08A', 6 + flicker * 0.5, 0.95);
    }
  },
};

export function trailBurns(p: TrickPoint, t: number): boolean {
  return t > p.at + TRAIL_LIGHTS_SEC && t < p.at + TRAIL_LIGHTS_SEC + TRAIL_BURNS_SEC;
}

export const BOILER_RADIUS = 215;
/** Share of its hull that, shot off during the charge, puts the boiler out. */
const BOILER_FIZZLE = 0.22;

/** Tortie: overheats for one big blast. Shoot it out, or get clear. `meter` is its hull at the start. */
export const tortieTrick: Trick = {
  color: '#FB923C',
  warn: 2.3,
  lasts: 0.1,
  begin: ({ e, s }) => {
    s.meter = e.hp + e.armor;
  },
  step: ({ w, e, s, dt, hits, hurt }) => {
    if (s.t < 0) {
      const goal = inArena(w, w.player.x, w.player.y, 60);
      flyTo(e, goal.x, goal.y, 60, dt);
      e.angle = angleTo(e, w.player);
      if (s.meter - (e.hp + e.armor) >= (e.maxHp + e.maxArmor) * BOILER_FIZZLE) {
        e.staggerTimer = 1;
        e.fireCooldown = 1.6;
        s.meter = -1;
        s.done = true;
      }
      return;
    }
    if (hits(0) && touches(w, e.x, e.y, BOILER_RADIUS)) hurt(1.4);
  },
  draw: (ctx, { e, s }) => {
    const heat = clamp(1 + s.t / tortieTrick.warn, 0, 1);
    disc(ctx, e.x, e.y, BOILER_RADIUS * heat, tortieTrick.color, 0.1 + heat * 0.12);
    ring(ctx, e.x, e.y, BOILER_RADIUS, tortieTrick.color, 3, 0.85, [16, 10]);
    ring(ctx, e.x, e.y, BOILER_RADIUS * heat, '#FEF08A', 2.5, 0.8);
    // The gauge: how much more it takes to put it out.
    const lost = clamp((s.meter - (e.hp + e.armor)) / ((e.maxHp + e.maxArmor) * BOILER_FIZZLE), 0, 1);
    ctx.save();
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 15, -Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - lost));
    ctx.stroke();
    ctx.restore();
  },
};

/** How far behind you the head of the snake flies, and how long its body is, in seconds. */
export const SNAKE_DELAY = 0.95;
const SNAKE_BODY = 0.6;
const SNAKE_JOINTS = 9;

/** Caracal: a fire snake flies the exact path you flew. Never double back. */
export const caracalTrick: Trick = {
  color: '#FB7185',
  warn: 0.6,
  lasts: 3.4,
  begin: ({ e, s }) => {
    s.x = e.x;
    s.y = e.y;
  },
  step: ({ w, e, s, hurt }) => {
    s.points.push({ x: w.player.x, y: w.player.y, at: s.t });
    while (s.points.length > 1 && s.points[1].at < s.t - SNAKE_DELAY - SNAKE_BODY - 0.1) s.points.shift();
    if (s.t < 0) {
      s.x = e.x;
      s.y = e.y;
      e.angle = angleTo(e, w.player);
      return;
    }
    s.free = true;
    if (snakeJoints(s).some((j) => touches(w, j.x, j.y, 9))) hurt();
  },
  draw: (ctx, { s }) => {
    if (s.t < 0) {
      ring(ctx, s.x, s.y, 30, caracalTrick.color, 5, 0.9, [22, 12]);
      return;
    }
    const fade = clamp((caracalTrick.lasts - s.t) / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    const joints = snakeJoints(s);
    for (let i = joints.length - 1; i >= 0; i -= 1) {
      shotDot(ctx, joints[i].x, joints[i].y, i === 0 ? 13 : 11 - i * 0.6, i % 2 === 0 ? caracalTrick.color : '#F97316');
    }
    ctx.restore();
  },
};

export function snakeJoints(s: { t: number; x: number; y: number; points: TrickPoint[] }): { x: number; y: number }[] {
  const joints: { x: number; y: number }[] = [];
  for (let i = 0; i < SNAKE_JOINTS; i += 1) {
    const at = s.t - SNAKE_DELAY - (i / (SNAKE_JOINTS - 1)) * SNAKE_BODY;
    const on = s.points.find((p) => p.at >= at) ?? s.points[s.points.length - 1];
    // It uncoils from the caracal and joins your path.
    const join = clamp((s.t - (i / (SNAKE_JOINTS - 1)) * SNAKE_BODY) / 0.8, 0, 1);
    joints.push({ x: s.x + (on.x - s.x) * join, y: s.y + (on.y - s.y) * join });
  }
  return joints;
}
