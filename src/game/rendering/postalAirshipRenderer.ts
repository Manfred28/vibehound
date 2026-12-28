/**
 * The postal airship of the Airship Escort event, seen from above and flying east.
 * The hull is painted once to an offscreen canvas; propellers, smoke, the guard shield and
 * the route are drawn live.
 */
import type { AirshipEscortState } from '../world/worldTypes';

const INK = '#16121A';
const TAU = Math.PI * 2;
/** Painted at this multiple of world size so it stays sharp on HiDPI screens. */
const PAINT_SCALE = 3;
const PAINT_W = 208;
const PAINT_H = 124;

type HullLook = 'normal' | 'flash';
const hullCache: Partial<Record<HullLook, HTMLCanvasElement>> = {};

/** Teardrop gas bag: round nose to the east, long taper to the tail. */
function traceEnvelope(ctx: CanvasRenderingContext2D, widthMult = 1): void {
  const h = 31 * widthMult;
  ctx.beginPath();
  ctx.moveTo(80, 0);
  ctx.bezierCurveTo(78, -h * 0.72, 50, -h, 18, -h);
  ctx.bezierCurveTo(-24, -h, -58, -h * 0.62, -84, -h * 0.12);
  ctx.quadraticCurveTo(-88, 0, -84, h * 0.12);
  ctx.bezierCurveTo(-58, h * 0.62, -24, h, 18, h);
  ctx.bezierCurveTo(50, h, 78, h * 0.72, 80, 0);
  ctx.closePath();
}

function inkShape(ctx: CanvasRenderingContext2D, fill: string | CanvasGradient, line = 2.4): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.stroke();
}

function paintFin(ctx: CanvasRenderingContext2D, side: 1 | -1): void {
  ctx.save();
  ctx.scale(1, side);
  ctx.beginPath();
  ctx.moveTo(-44, 14);
  ctx.quadraticCurveTo(-66, 24, -80, 40);
  ctx.lineTo(-97, 40);
  ctx.quadraticCurveTo(-94, 20, -84, 4);
  ctx.closePath();
  inkShape(ctx, '#A32A2F');
  // Cream trailing panel and ribs
  ctx.beginPath();
  ctx.moveTo(-83, 38.6);
  ctx.lineTo(-95.4, 38.6);
  ctx.quadraticCurveTo(-93, 22, -86, 9);
  ctx.closePath();
  ctx.fillStyle = '#F0DDB0';
  ctx.fill();
  ctx.strokeStyle = 'rgba(22, 18, 26, 0.6)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-83, 38);
  ctx.lineTo(-85, 9);
  ctx.moveTo(-72, 30);
  ctx.lineTo(-76, 9);
  ctx.moveTo(-61, 23);
  ctx.lineTo(-67, 9);
  ctx.stroke();
  ctx.restore();
}

function paintEngine(ctx: CanvasRenderingContext2D, side: 1 | -1): void {
  ctx.save();
  ctx.scale(1, side);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-14, 24);
  ctx.lineTo(-10, 42);
  ctx.moveTo(6, 26);
  ctx.lineTo(2, 42);
  ctx.stroke();
  ctx.strokeStyle = '#B98236';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-20, 38, 34, 13, 6);
  const brass = ctx.createLinearGradient(0, side > 0 ? 38 : 51, 0, side > 0 ? 51 : 38);
  brass.addColorStop(0, '#F2CB74');
  brass.addColorStop(0.5, '#B07A30');
  brass.addColorStop(1, '#5E3A17');
  inkShape(ctx, brass);
  ctx.fillStyle = INK;
  for (let i = 0; i < 4; i += 1) ctx.fillRect(-13 + i * 6, 41, 1.6, 7);
  ctx.restore();
}

/** Lashed mail sacks showing past the flank of the bag. */
function paintMailSacks(ctx: CanvasRenderingContext2D, side: 1 | -1): void {
  const sacks = [
    { x: -36, y: 24, r: 7.5, c: '#9C7443' },
    { x: 24, y: 31, r: 8, c: '#B58A52' },
    { x: 37, y: 29, r: 7, c: '#8B6437' },
  ];
  for (const s of sacks) {
    ctx.beginPath();
    ctx.ellipse(s.x, s.y * side, s.r * 1.15, s.r, 0, 0, TAU);
    inkShape(ctx, s.c, 2);
  }
}

/** A small hound on lookout in the crow's nest. */
function paintLookout(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.arc(46, 0, 10.5, 0, TAU);
  inkShape(ctx, '#6B431E', 2);
  ctx.beginPath();
  ctx.arc(46, 0, 7.6, 0, TAU);
  ctx.fillStyle = '#2B190D';
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(43.5, side * 5.6, 4.4, 2.5, side * 0.35, 0, TAU);
    inkShape(ctx, '#6E3F1B', 1.1);
  }
  ctx.beginPath();
  ctx.ellipse(46, 0, 5.4, 5, 0, 0, TAU);
  inkShape(ctx, '#B8793D', 1.2);
  ctx.beginPath();
  ctx.ellipse(51.2, 0, 3.8, 2.7, 0, 0, TAU);
  inkShape(ctx, '#D9A566', 1.1);
  ctx.beginPath();
  ctx.arc(54.2, 0, 1.4, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.fillStyle = '#BFE6F5';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(47.6, side * 2.4, 1.7, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
}

/** Sealed letter painted on the bag, so it reads as the Post at a glance. */
function paintLetterCrest(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.translate(6, 0);
  ctx.beginPath();
  ctx.roundRect(-19, -12.5, 38, 25, 2);
  inkShape(ctx, '#FFF6DF', 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-18, -11.5);
  ctx.lineTo(0, 3);
  ctx.lineTo(18, -11.5);
  ctx.moveTo(-18, 11.5);
  ctx.lineTo(-5, -0.8);
  ctx.moveTo(18, 11.5);
  ctx.lineTo(5, -0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 2.5, 5, 0, TAU);
  inkShape(ctx, '#B3262E', 1.4);
  ctx.restore();
}

function paintHull(look: HullLook): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAINT_W * PAINT_SCALE;
  canvas.height = PAINT_H * PAINT_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(PAINT_SCALE, PAINT_SCALE);
  ctx.translate(PAINT_W / 2, PAINT_H / 2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const side of [1, -1] as const) {
    paintFin(ctx, side);
    paintEngine(ctx, side);
    paintMailSacks(ctx, side);
  }

  // Gas bag: cream canvas, lit from the upper left like every other sprite
  traceEnvelope(ctx);
  const skin = ctx.createLinearGradient(-10, -32, 10, 32);
  skin.addColorStop(0, '#FFF1CC');
  skin.addColorStop(0.34, '#EBCF95');
  skin.addColorStop(0.7, '#C1914F');
  skin.addColorStop(1, '#7A4E24');
  inkShape(ctx, skin, 3.2);

  ctx.save();
  traceEnvelope(ctx);
  ctx.clip();
  // Post Office red bands
  const red = ctx.createLinearGradient(0, -32, 0, 32);
  red.addColorStop(0, '#D8484B');
  red.addColorStop(0.55, '#A5282E');
  red.addColorStop(1, '#5F1419');
  for (const [x, w] of [
    [-62, 18],
    [-28, 7],
    [28, 7],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, -34);
    ctx.quadraticCurveTo(x + 7, 0, x, 34);
    ctx.lineTo(x + w, 34);
    ctx.quadraticCurveTo(x + w + 7, 0, x + w, -34);
    ctx.closePath();
    ctx.fillStyle = red;
    ctx.fill();
    ctx.strokeStyle = 'rgba(22, 18, 26, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // Shaded lower flank with ink hatching
  ctx.fillStyle = 'rgba(58, 28, 18, 0.26)';
  ctx.beginPath();
  ctx.moveTo(-90, 6);
  ctx.quadraticCurveTo(10, 24, 82, 8);
  ctx.lineTo(82, 40);
  ctx.lineTo(-90, 40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(22, 18, 26, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let x = -54; x < 62; x += 5) {
    ctx.moveTo(x, 21 + Math.abs(x) * 0.02);
    ctx.lineTo(x - 4, 30);
  }
  ctx.stroke();
  // Nose cap
  ctx.beginPath();
  ctx.moveTo(64, -34);
  ctx.quadraticCurveTo(70, 0, 64, 34);
  ctx.lineTo(90, 34);
  ctx.lineTo(90, -34);
  ctx.closePath();
  const cap = ctx.createLinearGradient(0, -20, 0, 20);
  cap.addColorStop(0, '#FFE29A');
  cap.addColorStop(0.5, '#C48B38');
  cap.addColorStop(1, '#6A431B');
  inkShape(ctx, cap, 1.8);
  ctx.restore();

  // Seams of the gas bag
  ctx.strokeStyle = 'rgba(70, 38, 18, 0.55)';
  ctx.lineWidth = 1.1;
  for (const m of [0.36, 0.72]) {
    traceEnvelope(ctx, m);
    ctx.stroke();
  }
  traceEnvelope(ctx);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Light catching the upper edge
  ctx.strokeStyle = 'rgba(255, 252, 236, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-40, -21.5);
  ctx.bezierCurveTo(-16, -27.5, 26, -30, 52, -20);
  ctx.stroke();

  // Upright tail fin, edge on
  ctx.beginPath();
  ctx.moveTo(-50, 0);
  ctx.quadraticCurveTo(-78, -4.5, -99, -2.5);
  ctx.lineTo(-99, 2.5);
  ctx.quadraticCurveTo(-78, 4.5, -50, 0);
  ctx.closePath();
  inkShape(ctx, '#C9393D', 1.8);

  paintLetterCrest(ctx);
  paintLookout(ctx);

  if (look === 'flash') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 226, 214, 0.72)';
    ctx.fillRect(-PAINT_W, -PAINT_H, PAINT_W * 2, PAINT_H * 2);
  }
  return canvas;
}

function drawPropellers(ctx: CanvasRenderingContext2D, escort: AirshipEscortState): void {
  for (const side of [-1, 1]) {
    const y = side * 44.5;
    const blade = Math.abs(Math.cos(escort.propAngle + side)) * 12;
    ctx.fillStyle = 'rgba(255, 244, 214, 0.2)';
    ctx.beginPath();
    ctx.ellipse(17, y, 2.6, 13, 0, 0, TAU);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(17, y - blade);
    ctx.lineTo(17, y + blade);
    ctx.stroke();
    ctx.strokeStyle = '#D8A556';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/** Smoke from a hurt hull, then fire. It streams west, behind the ship. */
function drawDamage(ctx: CanvasRenderingContext2D, hullFrac: number, time: number): void {
  if (hullFrac > 0.6) return;
  const leaks = hullFrac > 0.3 ? [{ x: -30, y: -12 }] : [{ x: -30, y: -12 }, { x: 20, y: 15 }, { x: -52, y: 7 }];
  for (const [n, leak] of leaks.entries()) {
    ctx.fillStyle = 'rgba(22, 18, 26, 0.75)';
    ctx.beginPath();
    ctx.ellipse(leak.x, leak.y, 7, 4.5, 0.3, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 6; i += 1) {
      const t = (time * 0.8 + i / 6 + n * 0.37) % 1;
      ctx.fillStyle = `rgba(58, 50, 56, ${0.55 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(leak.x - t * 62, leak.y - t * 12 + Math.sin(i * 2.4 + time * 3) * 3, 4 + t * 11, 0, TAU);
      ctx.fill();
    }
    if (hullFrac <= 0.3) {
      const lick = 6 + Math.sin(time * 21 + n * 2) * 2;
      ctx.fillStyle = '#F2761E';
      ctx.beginPath();
      ctx.ellipse(leak.x - 3, leak.y, lick + 3, 5, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#FFE07A';
      ctx.beginPath();
      ctx.ellipse(leak.x, leak.y, lick * 0.6, 2.8, 0, 0, TAU);
      ctx.fill();
    }
  }
}

/** The ring to stay in. Broken and amber while it waits, whole and green while you guard it. */
function drawGuardRing(ctx: CanvasRenderingContext2D, escort: AirshipEscortState, time: number): void {
  const g = escort.guard;
  const r = escort.auraRadius;
  if (g > 0.01) {
    const wash = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
    wash.addColorStop(0, 'rgba(52, 211, 153, 0)');
    wash.addColorStop(1, `rgba(52, 211, 153, ${0.17 * g})`);
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
  }
  const pulse = 0.55 + 0.25 * Math.sin(time * 4.5);
  ctx.save();
  ctx.lineWidth = 2.2 + g;
  ctx.strokeStyle = g > 0.5 ? `rgba(110, 231, 183, ${0.45 + 0.4 * g})` : `rgba(251, 191, 36, ${pulse})`;
  ctx.setLineDash(g > 0.5 ? [] : [12, 10]);
  ctx.lineDashOffset = -time * 16;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  ctx.restore();

  if (g > 0.5) return;
  // Waiting: arrows call the player in
  ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
  const inset = 14 + 8 * ((time * 1.2) % 1);
  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate((i * TAU) / 4 + TAU / 8);
    ctx.translate(r - inset, 0);
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(5, -8);
    ctx.lineTo(1, 0);
    ctx.lineTo(5, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** The softened damage, made visible: riveted plates of light close around the hull. */
function drawGuardShield(ctx: CanvasRenderingContext2D, escort: AirshipEscortState, time: number): void {
  const g = escort.guard;
  if (g <= 0.01) return;
  const struck = Math.min(1, escort.guardFlash / 0.3);
  const rx = 108 - 6 * (1 - g);
  const ry = 62 - 6 * (1 - g);
  ctx.save();
  ctx.globalAlpha = g;
  ctx.fillStyle = `rgba(167, 243, 208, ${0.07 + 0.3 * struck})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fill();
  const plates = 8;
  const turn = time * 0.35;
  for (let i = 0; i < plates; i += 1) {
    const a = turn + (i * TAU) / plates;
    ctx.strokeStyle = 'rgba(12, 48, 40, 0.75)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, a, a + (TAU / plates) * 0.78);
    ctx.stroke();
    ctx.strokeStyle = struck > 0 ? '#F0FFF8' : '#6EE7B7';
    ctx.lineWidth = 3 + struck * 2;
    ctx.stroke();
  }
  ctx.restore();
}

/** Dotted flight line to the edge of the sky. */
export function drawAirshipRoute(
  ctx: CanvasRenderingContext2D,
  escort: AirshipEscortState,
  routeY: (x: number) => number,
  exitX: number
): void {
  const guarded = escort.guard > 0.5;
  for (let x = Math.ceil((escort.x + 112) / 34) * 34; x < exitX - 12; x += 34) {
    const y = routeY(x);
    const angle = Math.atan2(routeY(x + 6) - y, 6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fillStyle = guarded ? 'rgba(110, 231, 183, 0.6)' : 'rgba(255, 236, 184, 0.42)';
    ctx.strokeStyle = 'rgba(22, 18, 26, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

function drawHullBar(ctx: CanvasRenderingContext2D, hullFrac: number): void {
  const w = 78;
  const y = 70;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(-w / 2 - 3, y - 3, w + 6, 12, 4);
  ctx.fill();
  ctx.strokeStyle = '#C6923A';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = hullFrac > 0.6 ? '#34D399' : hullFrac > 0.3 ? '#FBBF24' : '#F87171';
  ctx.fillRect(-w / 2, y, w * hullFrac, 6);
}

export function drawPostalAirship(
  ctx: CanvasRenderingContext2D,
  escort: AirshipEscortState,
  time: number
): void {
  const hullFrac = Math.max(0, escort.hp / Math.max(1, escort.maxHp));
  const look: HullLook = escort.hitFlash > 0.12 ? 'flash' : 'normal';
  const hull = (hullCache[look] ??= paintHull(look));

  ctx.save();
  ctx.translate(escort.x, escort.y);
  drawGuardRing(ctx, escort, time);
  ctx.save();
  // Bobs on the wind even while it waits
  ctx.translate(0, Math.sin(time * 1.7) * 3);
  ctx.rotate(escort.tilt + Math.sin(time * 1.1) * 0.02);
  ctx.drawImage(hull, -PAINT_W / 2, -PAINT_H / 2, PAINT_W, PAINT_H);
  drawPropellers(ctx, escort);
  drawDamage(ctx, hullFrac, time);
  drawGuardShield(ctx, escort, time);
  ctx.restore();
  drawHullBar(ctx, hullFrac);
  ctx.restore();
}
