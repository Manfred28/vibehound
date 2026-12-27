/**
 * Burning ground of Napalm Canister, Incendiary Flare+ and the fire relics.
 *
 * The smouldering bed and the flames lie under the enemies. A light veil of the same flames goes in front,
 * so a patch under a boss still shows while enemies and their aim lines stay readable. Everything is painted once into small canvases and then stamped,
 * since two dozen fires can burn at once.
 */
import { type EngineWorldState, MAX_FIRE_ZONES } from '../engineState';
import type { FireZone } from '../world/ordnanceTypes';

const FLAME_FRAMES = 16;
const FLAME_W = 72;
const FLAME_H = 112;
/** Height of the flame's foot above the bottom of its canvas. */
const FLAME_FOOT = 14;
const BED_VARIANTS = 3;
const BED_SIZE = 256;
/** Radius of the burnt area inside the bed canvas; the smoke around it fades out in the margin. */
const BED_RADIUS = 100;
const GOLDEN_ANGLE = 2.39996;

interface FirePalette {
  /** Flame layers from the outside in. */
  layers: readonly [string, string, string, string];
  char: string;
  coal: string;
  glow: string;
  spark: string;
}

const AMBER: FirePalette = {
  layers: ['#8E1F12', '#E2500F', '#FB9A2B', '#FFEFB0'],
  char: '26, 13, 10',
  coal: '214, 66, 14',
  glow: '251, 146, 60',
  spark: '#FFD27A',
};
/** Overcharged shots burn green, like the rest of their effects. */
const JADE: FirePalette = {
  layers: ['#07503F', '#0C9A70', '#3FDDA2', '#E4FFF1'],
  char: '6, 22, 19',
  coal: '14, 140, 100',
  glow: '52, 211, 153',
  spark: '#A7F3D0',
};

interface FireArt {
  flames: HTMLCanvasElement[];
  beds: HTMLCanvasElement[];
  smoke: HTMLCanvasElement;
}

const artCache = new Map<FirePalette, FireArt>();

function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  return canvas;
}

/** Repeatable 0–1 noise, so a bed looks the same every session. */
function noise(n: number): number {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(0.55, `rgba(${rgb}, ${alpha * 0.62})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** One curling tongue: a fat belly that narrows into a tip swaying with `phase`. */
function tongue(
  ctx: CanvasRenderingContext2D,
  x: number,
  foot: number,
  width: number,
  height: number,
  sway: number,
  phase: number
): void {
  const steps = 14;
  const at = (t: number, side: number): [number, number] => {
    const belly = Math.sin(Math.PI * Math.min(1, 0.24 + t * 0.76)) ** 0.8 * (1 - t * 0.35);
    const ripple = 1 + 0.16 * Math.sin(t * 7.5 - phase * 2 + side);
    const lean = sway * t * t * Math.sin(phase + t * 2.6) + sway * 0.55 * t * Math.sin(t * 5.2 - phase);
    return [x + lean + side * width * 0.5 * belly * ripple, foot - t * height];
  };
  ctx.beginPath();
  ctx.moveTo(...at(0, -1));
  for (let i = 1; i <= steps; i += 1) ctx.lineTo(...at(i / steps, -1));
  for (let i = steps - 1; i >= 0; i -= 1) ctx.lineTo(...at(i / steps, 1));
  ctx.quadraticCurveTo(x, foot + width * 0.3, ...at(0, -1));
  ctx.fill();
}

function paintFlame(palette: FirePalette, frame: number): HTMLCanvasElement {
  return paint(FLAME_W, FLAME_H, (ctx) => {
    const phase = (frame / FLAME_FRAMES) * Math.PI * 2;
    const foot = FLAME_H - FLAME_FOOT;
    const mid = FLAME_W / 2;
    ctx.lineJoin = 'round';
    palette.layers.forEach((color, layer) => {
      const size = [1, 0.8, 0.56, 0.3][layer];
      ctx.fillStyle = color;
      ctx.globalAlpha = [0.5, 0.7, 0.75, 0.6][layer];
      const rise = 1 + 0.07 * Math.sin(phase * 2 + layer);
      const base = foot - layer * 1.6;
      if (layer < 3) {
        tongue(ctx, mid - 13, base, 19 * size, 46 * size * (1 + 0.12 * Math.sin(phase + 1.4)), 6, phase + 1.9);
        tongue(ctx, mid + 13, base, 18 * size, 56 * size * (1 + 0.12 * Math.sin(phase + 3.6)), 7, phase + 4.1);
      }
      tongue(ctx, mid, base, 32 * size, 86 * size * rise, 9, phase);
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    const fade = ctx.createLinearGradient(0, foot - 26, 0, FLAME_H);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fade.addColorStop(0.75, 'rgba(0, 0, 0, 0.9)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, foot - 26, FLAME_W, FLAME_H);
    ctx.globalCompositeOperation = 'source-over';
    // A torn-off lick that rises and shrinks once per loop
    const t = frame / FLAME_FRAMES;
    ctx.globalAlpha = 0.85 * (1 - t);
    ctx.fillStyle = palette.layers[1];
    tongue(ctx, mid + 7 + 5 * Math.sin(phase), 34 - t * 18, 7 * (1 - t * 0.6), 15 * (1 - t * 0.5), 3, phase);
  });
}

function paintBed(palette: FirePalette, variant: number): HTMLCanvasElement {
  return paint(BED_SIZE, BED_SIZE, (ctx) => {
    const c = BED_SIZE / 2;
    const rnd = (i: number): number => noise(variant * 97 + i);
    // Smoke and char in overlapping dabs: a ragged edge, no outline
    for (let i = 0; i < 26; i += 1) {
      const a = i * GOLDEN_ANGLE + rnd(i);
      const d = BED_RADIUS * 0.86 * Math.sqrt((i + 0.5) / 26);
      blob(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d, 24 + rnd(i + 40) * 18, palette.char, 0.42);
    }
    blob(ctx, c, c, BED_RADIUS * 1.02, palette.coal, 0.72);
    // Burning patches inside it, brighter towards the middle
    for (let i = 0; i < 30; i += 1) {
      const a = i * GOLDEN_ANGLE + rnd(i + 80) * 0.8;
      const frac = Math.sqrt((i + 0.5) / 30);
      const d = BED_RADIUS * 0.84 * frac;
      const x = c + Math.cos(a) * d;
      const y = c + Math.sin(a) * d;
      const r = 8 + rnd(i + 120) * 14;
      blob(ctx, x, y, r, palette.coal, 0.62);
      blob(ctx, x + 1, y + 1, r * 0.55, palette.glow, 0.72 - frac * 0.25);
    }
  });
}

function getArt(palette: FirePalette): FireArt {
  let art = artCache.get(palette);
  if (!art) {
    art = {
      flames: Array.from({ length: FLAME_FRAMES }, (_, i) => paintFlame(palette, i)),
      beds: Array.from({ length: BED_VARIANTS }, (_, i) => paintBed(palette, i)),
      smoke: paint(64, 64, (ctx) => {
        for (let i = 0; i < 6; i += 1) {
          blob(ctx, 32 + Math.cos(i * 1.05) * 11, 32 + Math.sin(i * 1.05) * 10, 19, palette.char, 0.3);
        }
      }),
    };
    artCache.set(palette, art);
  }
  return art;
}

interface FireState {
  palette: FirePalette;
  /** Current radius while the fire spreads. */
  r: number;
  /** 0–1: fades in on ignition and out at the end. */
  presence: number;
  /** 1 while burning, sinking to 0 as the fuel runs out. */
  fuel: number;
}

function readFire(z: FireZone): FireState | null {
  const left = Math.max(0, z.duration - z.age);
  const presence = Math.min(1, z.age / 0.08) * Math.min(1, left / 0.4);
  if (presence <= 0.01) return null;
  const spread = 1 - (1 - Math.min(1, z.age / 0.24)) ** 3;
  return {
    palette: z.overcharged ? JADE : AMBER,
    r: z.radius * (0.5 + 0.5 * spread),
    presence,
    fuel: Math.min(1, left / 0.8),
  };
}

/** How much fire burns on this spot, 1 for a lone fire. Stacked flames are dimmed by it, so a boss stays readable. */
function getCrowding(world: EngineWorldState, z: FireZone): number {
  let sum = 1;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const other = world.fireZones[i];
    if (!other.active || other === z) continue;
    const reach = z.radius + other.radius;
    const overlap = 1 - Math.hypot(other.x - z.x, other.y - z.y) / reach;
    if (overlap > 0) sum += overlap * (readFire(other)?.presence ?? 0);
  }
  return sum;
}

/** The smouldering bed, under the enemies. Its burnt area is the area that hurts. */
export function renderFireZoneBeds(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const opacity = world.playerProjectileOpacity;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const z = world.fireZones[i];
    const fire = z.active ? readFire(z) : null;
    if (!fire) continue;
    const art = getArt(fire.palette);
    const size = (fire.r / BED_RADIUS) * BED_SIZE;
    const pulse = 0.9 + 0.1 * Math.sin(world.totalTime * 5.3 + z.seed);
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.save();
    ctx.rotate(z.seed);
    ctx.globalAlpha = opacity * fire.presence * pulse * (0.55 + 0.45 * fire.fuel);
    ctx.drawImage(art.beds[Math.floor(z.seed) % BED_VARIANTS], -size / 2, -size / 2, size, size);
    ctx.restore();

    // Smoke drifting off the top
    for (let s = 0; s < 4; s += 1) {
      const t = (world.totalTime * 0.42 + z.seed * 0.31 + s / 4) % 1;
      const w = fire.r * (0.55 + t * 0.6);
      const x = Math.sin(z.seed + s * 2.4) * fire.r * 0.5 + t * fire.r * 0.16;
      ctx.globalAlpha = opacity * fire.presence * Math.sin(t * Math.PI) * 0.6;
      ctx.drawImage(art.smoke, x - w / 2, -fire.r * (0.3 + t * 0.95) - w / 2, w, w);
    }

    // Player setting: a green outline around everything friendly
    if (world.projectileOutlines) {
      ctx.globalAlpha = 0.56 * fire.presence * Math.max(0.45, opacity);
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, fire.r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Flames and sparks at the given strength (0–1). */
export function renderFireZoneFlames(ctx: CanvasRenderingContext2D, world: EngineWorldState, strength: number): void {
  const opacity = world.playerProjectileOpacity;
  const now = world.totalTime;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const z = world.fireZones[i];
    const fire = z.active ? readFire(z) : null;
    if (!fire) continue;
    const art = getArt(fire.palette);
    const { r } = fire;
    const count = Math.round(8 + z.radius / 7);
    const alpha = (opacity * fire.presence * strength) / getCrowding(world, z) ** 0.8;
    ctx.save();
    ctx.translate(z.x, z.y);

    // Added as light, so neighbouring flames fuse into one blaze
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < count; k += 1) {
      const row = (k + 0.5) / count;
      const y = (row * 2 - 1) * r * 0.82;
      const halfWidth = Math.sqrt(Math.max(0, r * r * 0.74 - y * y));
      const x = (((k * 0.618 + z.seed * 0.137) % 1) * 2 - 1) * halfWidth;
      const vary = noise(k + Math.floor(z.seed * 10));
      const centre = 1 - Math.hypot(x, y) / r;
      const h = (24 + r * 0.42) * (0.4 + vary * 0.45 + centre * 0.75) * (0.3 + 0.7 * fire.fuel);
      const w = h * (FLAME_W / FLAME_H) * (1.25 + vary * 0.4);
      const frame = Math.floor(now * (15 + vary * 5) + vary * 97) % FLAME_FRAMES;
      const footY = y + h * (FLAME_FOOT / FLAME_H);
      ctx.globalAlpha = alpha;
      ctx.drawImage(art.flames[frame], x - w / 2, footY - h, w, h);
    }

    ctx.fillStyle = fire.palette.spark;
    const sparks = Math.round(3 + z.radius / 16);
    for (let k = 0; k < sparks; k += 1) {
      const t = (now * (0.7 + (k % 3) * 0.22) + z.seed * 0.23 + k / sparks) % 1;
      const x = Math.cos(k * GOLDEN_ANGLE + z.seed) * r * 0.62 + Math.sin(t * 6 + k * 1.8) * 6;
      const y = Math.sin(k * GOLDEN_ANGLE + z.seed) * r * 0.45 - t * (24 + r * 0.6);
      const size = 1.9 * (1 - t * 0.6);
      ctx.globalAlpha = alpha * (1 - t * t);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
