/**
 * Squall lines of the Stormfront Slalom: a rolling thunderhead with one gap in it, marked by
 * two brass storm lanterns. While it is telegraphed, the cloud swells up at the arena edge.
 */
import type { ArenaBounds } from '../world/arenaBounds';
import type { StormfrontSlalomWall } from '../world/worldTypes';

const INK = '#0E1420';
const TAU = Math.PI * 2;
const PUFF_STEP = 19;

/** Cheap stable noise, so a cloud keeps its shape from frame to frame. */
function noise(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

interface Puff {
  x: number;
  y: number;
  r: number;
}

/** Billows of one bank of cloud, from the arena edge to the gap. */
function getPuffs(wall: StormfrontSlalomWall, fromY: number, toY: number, seed: number, swell: number, time: number): Puff[] {
  const puffs: Puff[] = [];
  const half = wall.width * 0.5;
  const count = Math.max(1, Math.ceil(Math.abs(toY - fromY) / PUFF_STEP));
  for (let i = 0; i <= count; i += 1) {
    const y = fromY + ((toY - fromY) * i) / count;
    // The bank tapers to a rolled lip at the gap, so the way through is easy to read
    const lip = Math.min(1, 0.5 + (count - i) * 0.17);
    for (let k = 0; k < 2; k += 1) {
      const n = noise(i * 2 + k + seed * 13);
      const big = noise(i * 5 + k * 3 + seed * 29) > 0.62 ? 1.45 : 1;
      const churn = Math.sin(time * (1.1 + n) + i * 1.7 + k * 2 + seed);
      puffs.push({
        x: wall.x + (k === 0 ? -1 : 1) * half * (0.2 + n * 0.62) * lip,
        y: y + (n - 0.5) * 20,
        r: (13 + n * 9 + churn * 1.8) * big * lip * swell,
      });
    }
  }
  return puffs;
}

function fillPuffs(ctx: CanvasRenderingContext2D, puffs: Puff[], color: string, grow: number, dx: number, dy: number, scale = 1): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const p of puffs) {
    const r = Math.max(0.5, p.r * scale + grow);
    ctx.moveTo(p.x + dx + r, p.y + dy);
    ctx.arc(p.x + dx, p.y + dy, r, 0, TAU);
  }
  ctx.fill();
}

function drawBolt(ctx: CanvasRenderingContext2D, x: number, fromY: number, toY: number, seed: number): void {
  const steps = Math.max(3, Math.round(Math.abs(toY - fromY) / 20));
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    points.push([x + (noise(seed + i * 3.1) - 0.5) * 30, fromY + ((toY - fromY) * i) / steps]);
  }
  const trace = () => {
    ctx.beginPath();
    points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    // One fork
    const [fx, fy] = points[Math.floor(steps / 2)];
    const dir = noise(seed + 9) > 0.5 ? 1 : -1;
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + dir * 13, fy + 11);
    ctx.lineTo(fx + dir * 17, fy + 27);
    ctx.stroke();
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(96, 190, 255, 0.5)';
  ctx.lineWidth = 9;
  trace();
  ctx.strokeStyle = '#F4FBFF';
  ctx.lineWidth = 2.6;
  trace();
}

function drawBank(
  ctx: CanvasRenderingContext2D,
  wall: StormfrontSlalomWall,
  fromY: number,
  toY: number,
  seed: number,
  swell: number,
  time: number
): void {
  if (Math.abs(toY - fromY) < 8) return;
  const puffs = getPuffs(wall, fromY, toY, seed, swell, time);
  const trail = -Math.sign(wall.vx);
  const top = Math.min(fromY, toY);
  const bottom = Math.max(fromY, toY);

  // Torn scud dragged behind the front
  fillPuffs(ctx, puffs, 'rgba(24, 36, 58, 0.42)', 4, trail * 20, 5);
  fillPuffs(ctx, puffs, 'rgba(24, 36, 58, 0.24)', 2, trail * 42, 10, 0.85);

  // Lightning lights the cloud from inside, then strikes through it
  const beat = Math.floor(time * 2.6 + seed * 3.7);
  const phase = time * 2.6 + seed * 3.7 - beat;
  const striking = noise(beat + seed) > 0.35 && phase < 0.32;

  fillPuffs(ctx, puffs, INK, 3, 0, 0);
  // Overlapping washes, so neighbours melt into one mass and only the big billows stand out
  fillPuffs(ctx, puffs, striking ? '#33507C' : '#1C2940', 0, 0, 0);
  fillPuffs(ctx, puffs, striking ? '#5F8CC4' : '#30435F', -1, -4, -4, 0.88);
  const billows = puffs.filter((p) => p.r > 19 * swell);
  for (const p of billows) {
    const r = p.r * 0.72;
    const light = ctx.createLinearGradient(p.x - r, p.y - r, p.x + r * 0.7, p.y + r * 0.7);
    light.addColorStop(0, striking ? '#DDF0FF' : '#7E9ABB');
    light.addColorStop(0.55, striking ? '#7FAEE2' : '#435B7C');
    light.addColorStop(1, striking ? '#5F8CC400' : '#30435F00');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(p.x - 4, p.y - 5, r, 0, TAU);
    ctx.fill();
  }

  // Curled ink strokes under the billows
  ctx.strokeStyle = 'rgba(10, 15, 26, 0.75)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const p of billows) {
    const r = p.r * 0.8;
    ctx.moveTo(p.x + r * Math.cos(-0.2), p.y + r * Math.sin(-0.2));
    ctx.arc(p.x, p.y, r, -0.2, 1.9);
  }
  ctx.stroke();

  // Rain driven ahead of it
  ctx.strokeStyle = `rgba(176, 214, 244, ${0.5 * swell})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let y = top + 6; y < bottom - 6; y += 15) {
    const t = (time * 2.8 + noise(y + seed)) % 1;
    const x = wall.x - trail * (26 + t * 34);
    ctx.moveTo(x, y + t * 12);
    ctx.lineTo(x - trail * 14, y + t * 12 + 11);
  }
  ctx.stroke();

  if (striking && swell > 0.6) {
    const len = Math.min(bottom - top, 150);
    const y0 = top + noise(beat * 1.7 + seed) * (bottom - top - len);
    drawBolt(ctx, wall.x, y0, y0 + len, beat);
  }
}

/** Brass storm lantern on a float, with a pennant that streams in the wind. */
function drawLantern(ctx: CanvasRenderingContext2D, x: number, y: number, lit: string, wind: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 0.75 + 0.25 * Math.sin(time * 7);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 40);
  glow.addColorStop(0, `${lit}${Math.round(150 * pulse).toString(16).padStart(2, '0')}`);
  glow.addColorStop(1, `${lit}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, TAU);
  ctx.fill();

  const flap = Math.sin(time * 11 + y) * 4;
  ctx.beginPath();
  ctx.moveTo(wind * 9, -6);
  ctx.quadraticCurveTo(wind * 22, -7 + flap, wind * 35, flap);
  ctx.quadraticCurveTo(wind * 22, 5 + flap, wind * 9, 6);
  ctx.closePath();
  ctx.fillStyle = '#C5343A';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i * TAU) / 8 + TAU / 16;
    ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
  }
  ctx.closePath();
  const brass = ctx.createLinearGradient(-10, -14, 10, 14);
  brass.addColorStop(0, '#FFE4A0');
  brass.addColorStop(0.5, '#BF8635');
  brass.addColorStop(1, '#5C3A18');
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, TAU);
  ctx.fillStyle = lit;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-2, -2.4, 3.2, 0, TAU);
  ctx.fillStyle = '#FFFDF2';
  ctx.fill();
  ctx.restore();
}

export function drawStormWall(
  ctx: CanvasRenderingContext2D,
  wall: StormfrontSlalomWall,
  ab: ArenaBounds,
  time: number
): void {
  const gateTop = wall.gapY - wall.gapHalfHeight;
  const gateBot = wall.gapY + wall.gapHalfHeight;
  const brew = wall.active ? 1 : 1 - Math.max(0, wall.telegraphTimer) / wall.maxTelegraphSec;
  const swell = 0.35 + 0.65 * brew;
  const lit = wall.passed ? '#34D399' : '#FFC93C';
  const heading = Math.sign(wall.vx) || 1;

  ctx.save();
  ctx.globalAlpha = 0.45 + 0.55 * brew;
  drawBank(ctx, wall, ab.minY - 12, gateTop - 16, 1, swell, time);
  drawBank(ctx, wall, ab.maxY + 12, gateBot + 16, 2, swell, time);
  ctx.globalAlpha = 1;

  // Lamplight across the gap: fly through here
  const half = wall.width * 0.62;
  const beam = ctx.createLinearGradient(wall.x - half, 0, wall.x + half, 0);
  beam.addColorStop(0, `${lit}00`);
  beam.addColorStop(0.5, `${lit}50`);
  beam.addColorStop(1, `${lit}00`);
  ctx.fillStyle = beam;
  ctx.fillRect(wall.x - half, gateTop, half * 2, gateBot - gateTop);
  if (!wall.passed) {
    // Arrows point into the oncoming gap
    ctx.fillStyle = `rgba(255, 236, 170, ${0.55 + 0.35 * Math.sin(time * 9)})`;
    for (const dy of [-46, 0, 46]) {
      ctx.beginPath();
      ctx.moveTo(wall.x - heading * 9, wall.gapY + dy);
      ctx.lineTo(wall.x + heading * 6, wall.gapY + dy - 9);
      ctx.lineTo(wall.x + heading * 1, wall.gapY + dy);
      ctx.lineTo(wall.x + heading * 6, wall.gapY + dy + 9);
      ctx.closePath();
      ctx.fill();
    }
  }
  drawLantern(ctx, wall.x, gateTop, lit, -heading, time);
  drawLantern(ctx, wall.x, gateBot, lit, -heading, time);
  ctx.restore();
}
