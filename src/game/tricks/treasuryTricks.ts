import { spawnBlastRing } from '../world/effects';
import type { EngineWorldState } from '../world/worldTypes';
import type { Trick, TrickState } from './trickTypes';
import { angleTo, clamp, disc, distance, line, lineTouches, ring, touches } from './trickKit';

// ==================== 1. COPPER MUNCHKIN: COIN ROLL ====================

export const COIN_ROLL_RADIUS = 46;
export const COIN_ROLL_SPEED = 620;

export function coinRollTrack(w: EngineWorldState): {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  perimeter: number;
} {
  const b = w.arenaBounds;
  const left = b.minX + COIN_ROLL_RADIUS;
  const right = b.maxX - COIN_ROLL_RADIUS;
  const top = b.minY + COIN_ROLL_RADIUS;
  const bottom = b.maxY - COIN_ROLL_RADIUS;
  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);
  return { left, right, top, bottom, width, height, perimeter: 2 * (width + height) };
}

function pointAtPerimeter(
  track: ReturnType<typeof coinRollTrack>,
  distAlong: number
): { x: number; y: number } {
  const d = ((distAlong % track.perimeter) + track.perimeter) % track.perimeter;
  if (d <= track.width) return { x: track.left + d, y: track.top };
  if (d <= track.width + track.height) return { x: track.right, y: track.top + (d - track.width) };
  if (d <= track.width * 2 + track.height) {
    return { x: track.right - (d - track.width - track.height), y: track.bottom };
  }
  return { x: track.left, y: track.bottom - (d - track.width * 2 - track.height) };
}

/** Position of the rolling coin along the arena perimeter track at `t >= 0`. */
export function coinRollPos(
  w: EngineWorldState,
  startDist: number,
  t: number
): { x: number; y: number; finished: boolean } {
  const track = coinRollTrack(w);
  const traveled = Math.max(0, t) * COIN_ROLL_SPEED;
  const pos = pointAtPerimeter(track, startDist + traveled);
  return { ...pos, finished: traveled >= track.perimeter };
}

/** Copper Munchkin: one huge coin rolls a lap around the outer 92px of the sky. Stay off the walls. */
export const munchkinTrick: Trick = {
  color: '#F5B041',
  warn: 0.9,
  lasts: 6.2,
  begin: ({ w, s }) => {
    const track = coinRollTrack(w);
    const candidates = [
      0,
      track.width * 0.5,
      track.width,
      track.width + track.height * 0.5,
      track.width + track.height,
      track.width * 1.5 + track.height,
      track.width * 2 + track.height,
      track.width * 2 + track.height * 1.5,
    ];
    let bestD = 0;
    let bestDistSq = -1;
    for (const c of candidates) {
      const pt = pointAtPerimeter(track, c);
      const d2 = (pt.x - w.player.x) ** 2 + (pt.y - w.player.y) ** 2;
      if (d2 > bestDistSq) {
        bestDistSq = d2;
        bestD = c;
      }
    }
    s.angle = bestD;
    const startPt = pointAtPerimeter(track, bestD);
    s.x = startPt.x;
    s.y = startPt.y;
    s.meter = 0; // 0 = has not hit player yet (hurts at most once)
  },
  step: ({ w, s, hurt }) => {
    if (s.t < 0) return;
    s.free = true;
    const pos = coinRollPos(w, s.angle, s.t);
    s.x = pos.x;
    s.y = pos.y;
    if (s.meter === 0 && touches(w, pos.x, pos.y, COIN_ROLL_RADIUS)) {
      s.meter = 1;
      hurt();
    }
    if (pos.finished) {
      s.done = true;
    }
  },
  draw: (ctx, { w, s }) => {
    const track = coinRollTrack(w);
    const b = w.arenaBounds;
    const outerBand = COIN_ROLL_RADIUS * 2;
    ctx.save();
    if (s.t < 0) {
      const p = clamp(1 + s.t / munchkinTrick.warn, 0, 1);
      // Translucent outer 92px danger lane highlight
      ctx.strokeStyle = `rgba(245, 176, 65, ${(0.12 + p * 0.16).toFixed(2)})`;
      ctx.lineWidth = outerBand;
      ctx.strokeRect(
        b.minX + COIN_ROLL_RADIUS,
        b.minY + COIN_ROLL_RADIUS,
        track.width,
        track.height
      );
      // Crisp dashed center track around the whole edge of the sky
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.45 + p * 0.5).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([16, 12]);
      ctx.strokeRect(track.left, track.top, track.width, track.height);
      ctx.setLineDash([]);
      // Glint at start point
      ring(ctx, s.x, s.y, COIN_ROLL_RADIUS * (1.2 - p * 0.2), '#FEF08A', 3, 0.4 + p * 0.55);
      ctx.restore();
      return;
    }

    // Subtle track guide while rolling
    ctx.strokeStyle = 'rgba(245, 176, 65, 0.26)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.strokeRect(track.left, track.top, track.width, track.height);
    ctx.setLineDash([]);

    // Giant rolling copper-gold coin (radius 46)
    const r = COIN_ROLL_RADIUS;
    const grad = ctx.createRadialGradient(s.x - r * 0.28, s.y - r * 0.28, r * 0.1, s.x, s.y, r);
    grad.addColorStop(0, '#FFFBEB');
    grad.addColorStop(0.42, '#FDE047');
    grad.addColorStop(0.8, '#D97706');
    grad.addColorStop(1, '#78350F');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1C1208';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ring(ctx, s.x, s.y, r * 0.74, '#FEF3C7', 2.4, 0.8);

    // Spinning crown notch showing roll motion
    const spin = s.t * 11;
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(s.x + Math.cos(spin) * r * 0.48, s.y + Math.sin(spin) * r * 0.48);
    ctx.lineTo(s.x - Math.cos(spin) * r * 0.48, s.y - Math.sin(spin) * r * 0.48);
    ctx.stroke();
    ctx.restore();
  },
};

// ==================== 2. STRONGBOX PERSIAN: LOCK-IN ====================

export const LOCKIN_HALF = 150;
export const LOCKIN_DOOR_HALF = 45;
export const LOCKIN_OPEN_SEC = 1.3;
export const LOCKIN_WALL_HW = 6;

export interface WallSegment {
  a: { x: number; y: number };
  b: { x: number; y: number };
}

/** Returns the 5 solid wall segments of Lock-In (3 full sides + 2 halves around the 90px door). */
export function lockInWalls(s: Pick<TrickState, 'x' | 'y' | 'angle'>): WallSegment[] {
  const x0 = s.x - LOCKIN_HALF;
  const x1 = s.x + LOCKIN_HALF;
  const y0 = s.y - LOCKIN_HALF;
  const y1 = s.y + LOCKIN_HALF;
  const doorSide = Math.round(s.angle); // 0: right, 1: bottom, 2: left, 3: top
  const walls: WallSegment[] = [];

  // Top side (3)
  if (doorSide === 3) {
    walls.push({ a: { x: x0, y: y0 }, b: { x: s.x - LOCKIN_DOOR_HALF, y: y0 } });
    walls.push({ a: { x: s.x + LOCKIN_DOOR_HALF, y: y0 }, b: { x: x1, y: y0 } });
  } else {
    walls.push({ a: { x: x0, y: y0 }, b: { x: x1, y: y0 } });
  }

  // Right side (0)
  if (doorSide === 0) {
    walls.push({ a: { x: x1, y: y0 }, b: { x: x1, y: s.y - LOCKIN_DOOR_HALF } });
    walls.push({ a: { x: x1, y: s.y + LOCKIN_DOOR_HALF }, b: { x: x1, y: y1 } });
  } else {
    walls.push({ a: { x: x1, y: y0 }, b: { x: x1, y: y1 } });
  }

  // Bottom side (1)
  if (doorSide === 1) {
    walls.push({ a: { x: x0, y: y1 }, b: { x: s.x - LOCKIN_DOOR_HALF, y: y1 } });
    walls.push({ a: { x: s.x + LOCKIN_DOOR_HALF, y: y1 }, b: { x: x1, y: y1 } });
  } else {
    walls.push({ a: { x: x0, y: y1 }, b: { x: x1, y: y1 } });
  }

  // Left side (2)
  if (doorSide === 2) {
    walls.push({ a: { x: x0, y: y0 }, b: { x: x0, y: s.y - LOCKIN_DOOR_HALF } });
    walls.push({ a: { x: x0, y: s.y + LOCKIN_DOOR_HALF }, b: { x: x0, y: y1 } });
  } else {
    walls.push({ a: { x: x0, y: y0 }, b: { x: x0, y: y1 } });
  }

  return walls;
}

/** Outward center of the 90px exit door. */
export function lockInDoorCenter(s: Pick<TrickState, 'x' | 'y' | 'angle'>): {
  x: number;
  y: number;
  nx: number;
  ny: number;
} {
  const doorSide = Math.round(s.angle);
  if (doorSide === 0) return { x: s.x + LOCKIN_HALF, y: s.y, nx: 1, ny: 0 };
  if (doorSide === 1) return { x: s.x, y: s.y + LOCKIN_HALF, nx: 0, ny: 1 };
  if (doorSide === 2) return { x: s.x - LOCKIN_HALF, y: s.y, nx: -1, ny: 0 };
  return { x: s.x, y: s.y - LOCKIN_HALF, nx: 0, ny: -1 };
}

/** Strongbox Persian: a 300px gold lockbox drops around you with one 90px door. Get out before it shuts. */
export const persianTrick: Trick = {
  color: '#D4AF5F',
  warn: 1.0,
  lasts: LOCKIN_OPEN_SEC + 0.05,
  begin: ({ w, s }) => {
    const b = w.arenaBounds;
    const pad = LOCKIN_HALF + 8;
    s.x = clamp(w.player.x, b.minX + pad, b.maxX - pad);
    s.y = clamp(w.player.y, b.minY + pad, b.maxY - pad);
    const midX = (b.minX + b.maxX) * 0.5;
    const midY = (b.minY + b.maxY) * 0.5;
    const dx = midX - s.x;
    const dy = midY - s.y;
    // Side nearest the middle of the sky (0: right, 1: bottom, 2: left, 3: top)
    if (Math.abs(dx) >= Math.abs(dy)) {
      s.angle = dx >= 0 ? 0 : 2;
    } else {
      s.angle = dy >= 0 ? 1 : 3;
    }
    s.meter = 0; // 0 = wall has not hurt yet
  },
  step: ({ w, s, hits, hurt }) => {
    if (s.t < 0) return;
    if (s.t < LOCKIN_OPEN_SEC) {
      if (s.meter === 0) {
        for (const seg of lockInWalls(s)) {
          if (lineTouches(w, seg.a, seg.b, LOCKIN_WALL_HW)) {
            s.meter = 1;
            hurt(0.6);
            break;
          }
        }
      }
    }
    if (hits(LOCKIN_OPEN_SEC)) {
      if (
        Math.abs(w.player.x - s.x) <= LOCKIN_HALF &&
        Math.abs(w.player.y - s.y) <= LOCKIN_HALF
      ) {
        hurt(1);
      }
      spawnBlastRing(w, s.x, s.y, LOCKIN_HALF * 1.15, '#FBBF24', false);
      s.done = true;
    }
  },
  draw: (ctx, { s }) => {
    const walls = lockInWalls(s);
    const door = lockInDoorCenter(s);
    ctx.save();
    if (s.t < 0) {
      const p = clamp(1 + s.t / persianTrick.warn, 0, 1);
      ctx.fillStyle = `rgba(212, 175, 95, ${(0.04 + p * 0.08).toFixed(2)})`;
      ctx.fillRect(s.x - LOCKIN_HALF, s.y - LOCKIN_HALF, LOCKIN_HALF * 2, LOCKIN_HALF * 2);
      for (const seg of walls) {
        line(ctx, seg.a, seg.b, '#D4AF5F', 4, 0.45 + p * 0.5, [12, 8]);
      }
    } else {
      const urgency = clamp(s.t / LOCKIN_OPEN_SEC, 0, 1);
      ctx.fillStyle = `rgba(245, 176, 65, ${(0.08 + urgency * 0.22).toFixed(2)})`;
      ctx.fillRect(s.x - LOCKIN_HALF, s.y - LOCKIN_HALF, LOCKIN_HALF * 2, LOCKIN_HALF * 2);
      for (const seg of walls) {
        line(ctx, seg.a, seg.b, '#1C1208', LOCKIN_WALL_HW * 2 + 4, 0.95);
        line(ctx, seg.a, seg.b, '#FBBF24', LOCKIN_WALL_HW * 2, 0.95);
        line(ctx, seg.a, seg.b, '#FEF9C3', 2.5, 0.9);
      }
      // Closing door gauge ticks at door frame edges
      const shutFrac = urgency;
      const tx = -door.ny;
      const ty = door.nx;
      const closedSpan = LOCKIN_DOOR_HALF * shutFrac * 0.45;
      for (const sgn of [-1, 1]) {
        const edgeX = door.x + tx * sgn * LOCKIN_DOOR_HALF;
        const edgeY = door.y + ty * sgn * LOCKIN_DOOR_HALF;
        line(
          ctx,
          { x: edgeX, y: edgeY },
          { x: edgeX - tx * sgn * closedSpan, y: edgeY - ty * sgn * closedSpan },
          '#FDE047',
          4,
          0.75
        );
      }
    }

    // Crisp outward exit chevron at the 90px door
    const ax = door.x + door.nx * 14;
    const ay = door.y + door.ny * 14;
    const perpX = -door.ny;
    const perpY = door.nx;
    ctx.strokeStyle = '#ECFDF5';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax - door.nx * 9 + perpX * 10, ay - door.ny * 9 + perpY * 10);
    ctx.lineTo(ax, ay);
    ctx.lineTo(ax - door.nx * 9 - perpX * 10, ay - door.ny * 9 - perpY * 10);
    ctx.stroke();
    ctx.restore();
  },
};

// ==================== 3. COMPOUND KORAT: BALANCE DUE ====================

export const BALANCE_START_OFFSET = (55 * Math.PI) / 180;
export const BALANCE_SWING_SEC = 1.1;
export const BALANCE_HOLD_SEC = 0.5;
export const BALANCE_STOP_CLEARANCE = 48;
export const BALANCE_MIN_DIST = 120;
export const BALANCE_BEAM_HW = 7.5;
export const BALANCE_BEAM_LEN = 1400;

export function balanceBeamAngles(s: Pick<TrickState, 't' | 'angle' | 'meter'>): {
  left: number;
  right: number;
  endOffset: number;
} {
  const lockedDist = Math.max(BALANCE_MIN_DIST, s.meter || BALANCE_MIN_DIST);
  const endOffset = Math.asin(Math.min(0.95, BALANCE_STOP_CLEARANCE / lockedDist));
  const frac = s.t < 0 ? 0 : clamp(s.t / BALANCE_SWING_SEC, 0, 1);
  const off = BALANCE_START_OFFSET + (endOffset - BALANCE_START_OFFSET) * frac;
  return {
    left: s.angle - off,
    right: s.angle + off,
    endOffset,
  };
}

/** Compound Korat: two beams swing inward and stop 48px either side of you. Hold still. */
export const koratTrick: Trick = {
  color: '#FDE047',
  warn: 0.9,
  lasts: BALANCE_SWING_SEC + BALANCE_HOLD_SEC,
  begin: ({ w, e, s }) => {
    s.x = e.x;
    s.y = e.y;
    s.angle = angleTo(e, w.player);
    s.meter = Math.max(BALANCE_MIN_DIST, distance(e, w.player));
    s.points = [];
  },
  step: ({ w, e, s, hurt }) => {
    s.x = e.x;
    s.y = e.y;
    if (s.t < 0) {
      // Follow player until 0.3s before wind-up ends, then lock.
      if (s.t < -0.3) {
        s.angle = angleTo(e, w.player);
        s.meter = Math.max(BALANCE_MIN_DIST, distance(e, w.player));
      }
      e.angle = s.angle;
      return;
    }
    e.angle = s.angle;
    if (s.points.length > 0) return; // Panicking into a beam costs one hit at most.
    const { left, right } = balanceBeamAngles(s);
    const origin = { x: s.x, y: s.y };
    const endL = {
      x: s.x + Math.cos(left) * BALANCE_BEAM_LEN,
      y: s.y + Math.sin(left) * BALANCE_BEAM_LEN,
    };
    const endR = {
      x: s.x + Math.cos(right) * BALANCE_BEAM_LEN,
      y: s.y + Math.sin(right) * BALANCE_BEAM_LEN,
    };
    if (
      lineTouches(w, origin, endL, BALANCE_BEAM_HW) ||
      lineTouches(w, origin, endR, BALANCE_BEAM_HW)
    ) {
      s.points.push({ x: w.player.x, y: w.player.y, at: s.t });
      hurt(1);
    }
  },
  draw: (ctx, { s }) => {
    const { left, right, endOffset } = balanceBeamAngles(s);
    const origin = { x: s.x, y: s.y };
    const endFor = (ang: number) => ({
      x: s.x + Math.cos(ang) * BALANCE_BEAM_LEN,
      y: s.y + Math.sin(ang) * BALANCE_BEAM_LEN,
    });

    if (s.t < 0) {
      const p = clamp(1 + s.t / koratTrick.warn, 0, 1);
      // Faint outer beams during wind-up + subtle final stop brackets once locked
      for (const ang of [left, right]) {
        line(ctx, origin, endFor(ang), '#FDE047', 3, 0.25 + p * 0.45, [10, 8]);
      }
      if (s.t >= -0.3) {
        for (const ang of [s.angle - endOffset, s.angle + endOffset]) {
          line(ctx, origin, endFor(ang), '#FEF9C3', 1.4, 0.28, [5, 7]);
        }
      }
      return;
    }

    const fadeOut = clamp((koratTrick.lasts - s.t) / 0.14, 0, 1);
    for (const ang of [left, right]) {
      const end = endFor(ang);
      line(ctx, origin, end, '#1C1208', (BALANCE_BEAM_HW * 2 + 4) * fadeOut, 0.85 * fadeOut);
      line(ctx, origin, end, '#F5B041', BALANCE_BEAM_HW * 2 * fadeOut, 0.92 * fadeOut);
      line(ctx, origin, end, '#FFFBEB', 5 * fadeOut, 0.95 * fadeOut);
    }
    disc(ctx, s.x, s.y, 10 * fadeOut, '#FFFBEB', 0.9 * fadeOut);
  },
};
