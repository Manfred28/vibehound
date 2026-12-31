import type { EngineWorldState } from '../world/worldTypes';
import { angleTo, disc, distance, flyTo, inArena, ring, touches } from './trickKit';
import type { Trick, TrickState } from './trickTypes';

export const TRANSIT_RADIUS = 60;
export const TRANSIT_SPEED = 130;
export const TRANSIT_SWAP_SEC = 0.8;

/** Where the row of moons is, and which of them are full (they hurt) at `t`. */
export function transitMoons(w: EngineWorldState, s: Pick<TrickState, 'side' | 'y'>, t: number): { x: number; y: number; full: boolean }[] {
  const b = w.arenaBounds;
  const y = s.y + s.side * TRANSIT_SPEED * Math.max(0, t);
  const beat = Math.floor(Math.max(0, t) / TRANSIT_SWAP_SEC);
  const count = Math.ceil((b.maxX - b.minX) / (TRANSIT_RADIUS * 2));
  const first = (b.minX + b.maxX) / 2 - (count - 1) * TRANSIT_RADIUS;
  return Array.from({ length: count }, (_, i) => ({ x: first + i * TRANSIT_RADIUS * 2, y, full: (i + beat) % 2 === 0 }));
}

/** Chartreux: a row of moons crosses the sky, full and dark by turns. Fly through a dark one. */
export const eclipseTrick: Trick = {
  color: '#FBBF24',
  warn: 1,
  lasts: 6.6,
  begin: ({ w, s }) => {
    const b = w.arenaBounds;
    // From the edge farther from the player.
    s.side = w.player.y - b.minY > b.maxY - w.player.y ? 1 : -1;
    s.y = s.side === 1 ? b.minY - TRANSIT_RADIUS : b.maxY + TRANSIT_RADIUS;
  },
  step: ({ w, s, hurt }) => {
    if (s.t < 0) return;
    s.free = true;
    if (s.meter === 0 && transitMoons(w, s, s.t).some((m) => m.full && touches(w, m.x, m.y, TRANSIT_RADIUS - 4))) {
      s.meter = 1;
      hurt();
    }
  },
  draw: (ctx, { w, s }) => {
    const b = w.arenaBounds;
    // Seconds into this beat; the moons blink just before they swap.
    const beat = Math.max(0, s.t) % TRANSIT_SWAP_SEC;
    const swapping = beat > TRANSIT_SWAP_SEC - 0.25;
    for (const m of transitMoons(w, s, s.t)) {
      const y = s.t < 0 ? (s.side === 1 ? b.minY + 8 : b.maxY - 8) : m.y;
      const alpha = s.t < 0 ? 0.35 + (1 + s.t / eclipseTrick.warn) * 0.5 : 1;
      if (m.full) {
        disc(ctx, m.x, y, TRANSIT_RADIUS - 3, '#F59E0B', alpha * 0.75);
        disc(ctx, m.x, y, TRANSIT_RADIUS * 0.62, '#FEF3C7', alpha * 0.85);
        ring(ctx, m.x, y, TRANSIT_RADIUS - 3, '#FFFBEB', 3.5, alpha);
      } else {
        disc(ctx, m.x, y, TRANSIT_RADIUS - 3, '#05060F', alpha * 0.45);
        ring(ctx, m.x, y, TRANSIT_RADIUS - 5, '#818CF8', 2, alpha * 0.8, [7, 7]);
      }
      if (swapping) ring(ctx, m.x, y, TRANSIT_RADIUS * 0.8, m.full ? '#1E1B4B' : '#FBBF24', 5, 0.9);
    }
  },
};

export const FENCING_NEAR = 130;
export const FENCING_FAR = 330;
/** The ring is marked for this long before he sweeps it. */
export const FENCING_MARK_SEC = 0.9;
const FENCING_STAND = 230;

/** Tuxedo: plants his feet and sweeps the ring his blade reaches. Go closer, or farther. */
export const tuxedoTrick: Trick = {
  color: '#FDE68A',
  warn: 1.6,
  lasts: 0.2,
  begin: ({ w, e, s }) => {
    const away = angleTo(w.player, e);
    const spots = [0, 0.7, -0.7, 1.4, -1.4, Math.PI].map((off) =>
      inArena(w, w.player.x + Math.cos(away + off) * FENCING_STAND, w.player.y + Math.sin(away + off) * FENCING_STAND, 60)
    );
    const spot = spots.find((at) => Math.abs(distance(at, w.player) - FENCING_STAND) < 20) ?? spots[0];
    s.x = spot.x;
    s.y = spot.y;
  },
  step: ({ w, e, s, dt, hits, hurt }) => {
    if (s.t < -FENCING_MARK_SEC) {
      flyTo(e, s.x, s.y, 700, dt);
      return;
    }
    // Wherever he got to is where he stands.
    if (s.meter === 0) {
      s.meter = 1;
      s.x = e.x;
      s.y = e.y;
    }
    e.vx = 0;
    e.vy = 0;
    if (!hits(0)) return;
    e.recoilTimer = 0.18;
    const near = distance(w.player, e);
    if (near >= FENCING_NEAR && touches(w, e.x, e.y, FENCING_FAR)) hurt();
  },
  draw: (ctx, { e, s }) => {
    if (s.meter === 0) return;
    const prog = Math.max(0, Math.min(1, 1 + s.t / FENCING_MARK_SEC));
    const mid = (FENCING_NEAR + FENCING_FAR) / 2;
    const width = FENCING_FAR - FENCING_NEAR;
    ring(ctx, e.x, e.y, mid, s.t >= 0 ? '#FFFBEB' : '#A78BFA', width, s.t >= 0 ? 0.6 : 0.1 + prog * 0.16);
    ring(ctx, e.x, e.y, FENCING_NEAR, '#FDE68A', 3, 0.6 + prog * 0.4, [12, 8]);
    ring(ctx, e.x, e.y, FENCING_FAR, '#FDE68A', 3, 0.6 + prog * 0.4, [12, 8]);
    // The blade comes round as the moment nears.
    const a = -Math.PI / 2 + prog * Math.PI * 2;
    ctx.save();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.x + Math.cos(a) * FENCING_NEAR, e.y + Math.sin(a) * FENCING_NEAR);
    ctx.lineTo(e.x + Math.cos(a) * FENCING_FAR, e.y + Math.sin(a) * FENCING_FAR);
    ctx.stroke();
    ctx.restore();
  },
};
