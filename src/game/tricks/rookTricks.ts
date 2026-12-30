import { ENEMY_BULLET_CAP } from '../world/constants';
import { spawnBlastRing } from '../world/effects';
import type { EngineWorldState } from '../world/worldTypes';
import type { Trick } from './trickTypes';
import { angleTo, clamp, disc, distance, line, ring, touches } from './trickKit';

// ==================== 1. CARD PARTNER: HOT CHIP ====================

export const HOT_CHIP_RADIUS = 70;
export const HOT_CHIP_HOP_SEC = 0.7;
export const HOT_CHIP_BOUNCES = 3;

/** Card Partner: a poker chip bounces three times (0.7s apart, 70px radius), locking on at each hop. Keep moving. */
export const cardPartnerTrick: Trick = {
  color: '#FB7185',
  warn: 0.6,
  lasts: 2.3,
  begin: ({ w, e, s }) => {
    s.x = e.x;
    s.y = e.y;
    s.meter = 0; // bounces resolved so far
    s.points = [{ x: w.player.x, y: w.player.y, at: 0 }];
  },
  step: ({ w, s, hurt }) => {
    if (s.t < 0) return;
    s.free = true;
    while (s.meter < HOT_CHIP_BOUNCES && s.t >= s.meter * HOT_CHIP_HOP_SEC) {
      const target = s.points[s.meter];
      if (!target) {
        s.done = true;
        return;
      }
      spawnBlastRing(w, target.x, target.y, HOT_CHIP_RADIUS, '#FB7185', true);
      if (touches(w, target.x, target.y, HOT_CHIP_RADIUS)) {
        hurt();
      }
      s.x = target.x;
      s.y = target.y;
      s.meter += 1;
      if (s.meter < HOT_CHIP_BOUNCES) {
        s.points.push({ x: w.player.x, y: w.player.y, at: s.meter * HOT_CHIP_HOP_SEC });
      } else {
        s.done = true;
        return;
      }
    }
  },
  draw: (ctx, { s }) => {
    const idx = Math.min(s.points.length - 1, s.meter);
    const target = s.points[idx];
    if (!target) return;

    const hopStart = idx === 0 ? -cardPartnerTrick.warn : (idx - 1) * HOT_CHIP_HOP_SEC;
    const hopDur = Math.max(0.1, target.at - hopStart);
    const frac = clamp((s.t - hopStart) / hopDur, 0, 1);

    // Landing ring locked onto the hop's target position.
    disc(ctx, target.x, target.y, HOT_CHIP_RADIUS, '#E11D48', 0.1 + frac * 0.18);
    ring(ctx, target.x, target.y, HOT_CHIP_RADIUS, '#FDA4AF', 2.4, 0.55 + frac * 0.4, [10, 6]);
    ring(ctx, target.x, target.y, HOT_CHIP_RADIUS * Math.max(0.1, 1 - frac), '#FEF08A', 2.2, 0.4 + frac * 0.5);

    // Hopping poker chip arcing from last bounce (s.x, s.y) to target.
    const cx = s.x + (target.x - s.x) * frac;
    const cy = s.y + (target.y - s.y) * frac - Math.sin(frac * Math.PI) * 58;
    const scale = 1 + Math.sin(frac * Math.PI) * 0.45;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#9F1239';
    ctx.strokeStyle = '#140E0A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FEF9EC';
    ctx.lineWidth = 3;
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2 + frac * 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.lineTo(Math.cos(a) * 12.2, Math.sin(a) * 12.2);
      ctx.stroke();
    }
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },
};

// ==================== 2. CARD BOUNCER: SHOWN THE DOOR ====================

export const SHOVE_DIST = 200;
export const SHOVE_SEC = 0.35;
export const SHOVE_WALL_PAD = 24;

export function shownTheDoorLanding(
  w: EngineWorldState,
  bouncerX: number,
  bouncerY: number,
  px = w.player.x,
  py = w.player.y
): { x: number; y: number; angle: number; hitsEdge: boolean } {
  const b = w.arenaBounds;
  const angle = Math.atan2(py - bouncerY, px - bouncerX);
  const rawX = px + Math.cos(angle) * SHOVE_DIST;
  const rawY = py + Math.sin(angle) * SHOVE_DIST;
  const hitsEdge =
    rawX <= b.minX + SHOVE_WALL_PAD ||
    rawX >= b.maxX - SHOVE_WALL_PAD ||
    rawY <= b.minY + SHOVE_WALL_PAD ||
    rawY >= b.maxY - SHOVE_WALL_PAD;
  return {
    x: clamp(rawX, b.minX + 20, b.maxX - 20),
    y: clamp(rawY, b.minY + 20, b.maxY - 20),
    angle,
    hitsEdge,
  };
}

/** Card Bouncer: shoves the player 200px straight away over 0.35s; harmless unless slammed into the edge. */
export const cardBouncerTrick: Trick = {
  color: '#F5B041',
  warn: 1.3,
  lasts: 0.45,
  begin: ({ w, e, s }) => {
    const land = shownTheDoorLanding(w, e.x, e.y);
    s.angle = land.angle;
    s.x = land.x;
    s.y = land.y;
    s.meter = 0; // 0 = no wall hit yet, 1 = wall slam dealt
  },
  step: ({ w, e, s, dt, hurt }) => {
    const b = w.arenaBounds;
    if (s.t < 0) {
      const land = shownTheDoorLanding(w, e.x, e.y);
      s.angle = land.angle;
      s.x = land.x;
      s.y = land.y;
      return;
    }
    s.free = true;
    const stepDist = (SHOVE_DIST / SHOVE_SEC) * dt;
    const nextX = w.player.x + Math.cos(s.angle) * stepDist;
    const nextY = w.player.y + Math.sin(s.angle) * stepDist;
    w.player.x = clamp(nextX, b.minX + 20, b.maxX - 20);
    w.player.y = clamp(nextY, b.minY + 20, b.maxY - 20);
    const hitEdge =
      nextX <= b.minX + SHOVE_WALL_PAD ||
      nextX >= b.maxX - SHOVE_WALL_PAD ||
      nextY <= b.minY + SHOVE_WALL_PAD ||
      nextY >= b.maxY - SHOVE_WALL_PAD;
    if (hitEdge && s.meter === 0) {
      s.meter = 1;
      spawnBlastRing(w, w.player.x, w.player.y, 64, '#F43F5E', true);
      hurt(1);
    }
    if (s.t >= SHOVE_SEC) {
      s.done = true;
    }
  },
  draw: (ctx, { w, e, s }) => {
    const p = w.player;
    const land =
      s.t < 0
        ? shownTheDoorLanding(w, e.x, e.y)
        : { x: s.x, y: s.y, angle: s.angle, hitsEdge: s.meter > 0 };
    const frac = s.t < 0 ? clamp(1 + s.t / cardBouncerTrick.warn, 0, 1) : 1;
    const col = land.hitsEdge ? '#F43F5E' : '#34D399';

    // Shove corridor from player to projected landing outline.
    line(ctx, { x: p.x, y: p.y }, { x: land.x, y: land.y }, col, 3, 0.55 + frac * 0.35, [10, 6]);

    // Ghost landing outline showing where the player will end up.
    ctx.save();
    ctx.translate(land.x, land.y);
    disc(ctx, 0, 0, 22, col, 0.14 + frac * 0.16);
    ring(ctx, 0, 0, 22, col, 2.4, 0.75 + frac * 0.2, [6, 4]);
    // Simple plane silhouette outline inside the landing circle.
    ctx.strokeStyle = land.hitsEdge ? '#FFE4E6' : '#D1FAE5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(0, 11);
    ctx.moveTo(-12, -2);
    ctx.lineTo(12, -2);
    ctx.moveTo(-5, 8);
    ctx.lineTo(5, 8);
    ctx.stroke();
    ctx.restore();

    // Subtle shove aura around the Bouncer during warning.
    if (s.t < 0) {
      ring(ctx, e.x, e.y, e.radius + 10 + (1 - frac) * 18, '#F5B041', 2.4, 0.45 + frac * 0.4);
    }
  },
};

// ==================== 3. CARD DEALER: SWITCH SEATS ====================

export const SWITCH_BURST_RADIUS = 80;
export const SWITCH_BURST_DELAY = 0.7;
export const SWITCH_SAFE_CLEARANCE = 120;

/** True when a bullet or active arena hazard is within 120px of the candidate landing spot. */
export function isSpotUnsafeForSwap(w: EngineWorldState, x: number, y: number): boolean {
  const r2 = SWITCH_SAFE_CLEARANCE * SWITCH_SAFE_CLEARANCE;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = w.enemyBullets[i];
    if (!b.active) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy <= r2) return true;
  }
  for (const f of w.lavaFissures) {
    if (distance({ x, y }, f) <= SWITCH_SAFE_CLEARANCE + f.radius) return true;
  }
  for (const s of w.runeSeals) {
    if (distance({ x, y }, s) <= SWITCH_SAFE_CLEARANCE + s.radius) return true;
  }
  for (const v of w.volatileBlasts) {
    if (distance({ x, y }, v) <= SWITCH_SAFE_CLEARANCE + v.radius) return true;
  }
  for (const sq of w.empSqualls) {
    if (sq.style === 'card_wall' && (sq.delaySec ?? 0) > sq.age) continue;
    const axisDist = sq.axis === 'horizontal' ? Math.abs(y - sq.pos) : Math.abs(x - sq.pos);
    const perp = sq.axis === 'horizontal' ? x : y;
    if (axisDist <= SWITCH_SAFE_CLEARANCE && Math.abs(perp - sq.gapCenter) > sq.gapHalfWidth - 12) {
      return true;
    }
  }
  for (const link of w.twinLinkConduits) {
    if (link.style === 'card_wire' && link.phase === 'slack') continue;
    const eA = w.enemies.find((e) => e.id === link.enemyAId && e.hp > 0);
    const eB = link.enemyBId >= 0 ? w.enemies.find((e) => e.id === link.enemyBId && e.hp > 0) : null;
    if (!eA) continue;
    const bx = eB ? eB.x : link.chip?.x ?? eA.x;
    const by = eB ? eB.y : link.chip?.y ?? eA.y;
    const dx = bx - eA.x;
    const dy = by - eA.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 1e-6 ? clamp(((x - eA.x) * dx + (y - eA.y) * dy) / len2, 0, 1) : 0;
    if (Math.hypot(x - (eA.x + dx * t), y - (eA.y + dy * t)) <= SWITCH_SAFE_CLEARANCE) return true;
  }
  for (const h of w.cardDealerLanes) {
    const nx = -h.dirY;
    const ny = h.dirX;
    const perp = (x - h.originX) * nx + (y - h.originY) * ny;
    for (const lane of h.lanes) {
      if (Math.abs(perp - lane.offset) <= h.laneWidth * 0.5 + SWITCH_SAFE_CLEARANCE) return true;
    }
  }
  return false;
}

/** Card Dealer: 1.0s warning with outlines at both spots, swaps places, then player's landing spot bursts 0.7s later. */
export const cardDealerTrick: Trick = {
  color: '#FDE047',
  warn: 1.0,
  lasts: 0.9,
  begin: ({ w, e, s }) => {
    s.x = e.x;
    s.y = e.y;
    s.angle = angleTo(e, w.player);
    s.meter = 0; // 0 = telegraphing swap, 1 = swapped & waiting for 0.7s burst, 2 = burst done
    if (isSpotUnsafeForSwap(w, e.x, e.y)) {
      s.done = true;
    }
  },
  step: ({ w, e, s, hurt }) => {
    const b = w.arenaBounds;
    if (s.t < 0) {
      s.x = e.x;
      s.y = e.y;
      return;
    }
    if (s.meter === 0) {
      if (isSpotUnsafeForSwap(w, e.x, e.y)) {
        spawnBlastRing(w, e.x, e.y, 44, '#94A3B8', false);
        s.done = true;
        return;
      }
      const oldPx = w.player.x;
      const oldPy = w.player.y;
      const landX = clamp(e.x, b.minX + 36, b.maxX - 36);
      const landY = clamp(e.y, b.minY + 36, b.maxY - 36);
      w.player.x = landX;
      w.player.y = landY;
      e.x = clamp(oldPx, b.minX + 36, b.maxX - 36);
      e.y = clamp(oldPy, b.minY + 36, b.maxY - 36);
      s.x = landX;
      s.y = landY;
      s.meter = 1;
      s.free = true;
      spawnBlastRing(w, landX, landY, 56, '#FDE047', false);
      spawnBlastRing(w, e.x, e.y, 48, '#FDE047', false);
      return;
    }
    if (s.meter === 1 && s.t >= SWITCH_BURST_DELAY) {
      s.meter = 2;
      spawnBlastRing(w, s.x, s.y, SWITCH_BURST_RADIUS, '#F43F5E', true);
      if (touches(w, s.x, s.y, SWITCH_BURST_RADIUS)) {
        hurt();
      }
      s.done = true;
    }
  },
  draw: (ctx, { w, e, s }) => {
    if (s.meter === 0) {
      const frac = clamp(1 + s.t / cardDealerTrick.warn, 0, 1);
      // Twin outlines at Dealer and player spots + connecting swap tether.
      line(ctx, { x: w.player.x, y: w.player.y }, { x: e.x, y: e.y }, '#FDE047', 2.2, 0.45 + frac * 0.45, [10, 7]);
      ring(ctx, w.player.x, w.player.y, 26, '#FDE047', 2.4, 0.65 + frac * 0.3, [6, 5]);
      ring(ctx, e.x, e.y, 26, '#FB7185', 2.8, 0.65 + frac * 0.35, [6, 5]);
      // Preview of the 80px blast ring that will appear after swap.
      ring(ctx, e.x, e.y, SWITCH_BURST_RADIUS, '#FB7185', 1.6, 0.25 + frac * 0.3, [8, 8]);
      return;
    }
    if (s.meter === 1) {
      const frac = clamp(s.t / SWITCH_BURST_DELAY, 0, 1);
      disc(ctx, s.x, s.y, SWITCH_BURST_RADIUS, '#E11D48', 0.14 + frac * 0.24);
      ring(ctx, s.x, s.y, SWITCH_BURST_RADIUS, '#FDA4AF', 3, 0.7 + frac * 0.3);
      ring(ctx, s.x, s.y, SWITCH_BURST_RADIUS * (1 - frac), '#FEF08A', 2.4, 0.55 + frac * 0.4);
    }
  },
};
