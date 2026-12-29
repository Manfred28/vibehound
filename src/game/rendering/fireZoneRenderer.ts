/**
 * Burning ground of Napalm Canister, Incendiary Flare+ and the fire relics.
 *
 * The smouldering bed and painterly flames lie under the enemies; a delicate translucent veil goes
 * in front so a patch under a boss still reads while enemies and bullets stay crisp and easy on
 * the eye. All flame, bed, and smoke frames are pre-painted once into small offscreen canvases and
 * stamped at runtime.
 */
import { type EngineWorldState, MAX_FIRE_ZONES } from '../engineState';
import type { FireZone } from '../world/ordnanceTypes';

const FLAME_FRAMES = 20;
const FLAME_W = 76;
const FLAME_H = 116;
/** Height of the flame's foot above the bottom of its canvas. */
const FLAME_FOOT = 16;
const BED_VARIANTS = 3;
const BED_SIZE = 256;
/** Radius of the burnt area inside the bed canvas; the smoke around it fades out in the margin. */
const BED_RADIUS = 100;
const GOLDEN_ANGLE = 2.39996;

interface FirePalette {
  /** Base, mid, tip, and inner-heart stops for painterly flame tongues. */
  outerBase: string;
  outerMid: string;
  outerTip: string;
  innerBase: string;
  innerMid: string;
  innerTip: string;
  coreRgb: string;
  char: string;
  coal: string;
  glow: string;
  spark: string;
}

const AMBER: FirePalette = {
  outerBase: 'rgba(124, 29, 18, 0.72)',
  outerMid: 'rgba(214, 78, 20, 0.62)',
  outerTip: 'rgba(245, 142, 42, 0.14)',
  innerBase: 'rgba(235, 108, 24, 0.76)',
  innerMid: 'rgba(251, 182, 74, 0.66)',
  innerTip: 'rgba(255, 232, 166, 0.16)',
  coreRgb: '255, 224, 150',
  char: '24, 14, 12',
  coal: '176, 54, 16',
  glow: '234, 124, 46',
  spark: '#FCD581',
};

/** Overcharged shots burn jade-emerald, matching the rest of their effects. */
const JADE: FirePalette = {
  outerBase: 'rgba(7, 74, 58, 0.72)',
  outerMid: 'rgba(14, 148, 108, 0.62)',
  outerTip: 'rgba(72, 214, 162, 0.14)',
  innerBase: 'rgba(22, 176, 126, 0.76)',
  innerMid: 'rgba(104, 232, 184, 0.66)',
  innerTip: 'rgba(222, 255, 240, 0.16)',
  coreRgb: '210, 255, 234',
  char: '8, 24, 20',
  coal: '14, 124, 88',
  glow: '52, 198, 146',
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
  g.addColorStop(0.55, `rgba(${rgb}, ${alpha * 0.52})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Smooth S-curving flame tongue with a tapered feathered tip swaying with `phase`. */
function traceTongue(
  ctx: CanvasRenderingContext2D,
  x: number,
  foot: number,
  width: number,
  height: number,
  sway: number,
  phase: number
): void {
  const steps = 16;
  const at = (t: number, side: number): [number, number] => {
    const belly = Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.85 * (1 - t * 0.42);
    const ripple = 1 + 0.11 * Math.sin(t * 6.4 - phase * 2 + side * 0.8);
    const lean =
      sway * t * t * Math.sin(phase + t * 2.3) +
      sway * 0.42 * t * Math.sin(t * 4.6 - phase);
    return [x + lean + side * width * 0.5 * belly * ripple, foot - t * height];
  };
  ctx.beginPath();
  ctx.moveTo(...at(0, -1));
  for (let i = 1; i <= steps; i += 1) ctx.lineTo(...at(i / steps, -1));
  for (let i = steps - 1; i >= 0; i -= 1) ctx.lineTo(...at(i / steps, 1));
  ctx.quadraticCurveTo(x, foot + width * 0.24, ...at(0, -1));
  ctx.closePath();
}

function fillGradientTongue(
  ctx: CanvasRenderingContext2D,
  x: number,
  foot: number,
  width: number,
  height: number,
  sway: number,
  phase: number,
  baseColor: string,
  midColor: string,
  tipColor: string
): void {
  const grad = ctx.createLinearGradient(x, foot + 4, x, foot - height);
  grad.addColorStop(0, baseColor);
  grad.addColorStop(0.5, midColor);
  grad.addColorStop(1, tipColor);
  ctx.fillStyle = grad;
  traceTongue(ctx, x, foot, width, height, sway, phase);
  ctx.fill();
}

function paintFlame(palette: FirePalette, frame: number): HTMLCanvasElement {
  return paint(FLAME_W, FLAME_H, (ctx) => {
    const phase = (frame / FLAME_FRAMES) * Math.PI * 2;
    const foot = FLAME_H - FLAME_FOOT;
    const mid = FLAME_W / 2;
    ctx.lineJoin = 'round';

    // Gentle warm base halo grounding the flame without neon blowout
    blob(ctx, mid, foot - 10, 24, palette.glow, 0.22);

    // Outer deep-amber painterly tongues (central + two soft curling flanks)
    const rise = 1 + 0.06 * Math.sin(phase * 2);
    fillGradientTongue(
      ctx,
      mid - 12,
      foot,
      19,
      48 * (1 + 0.1 * Math.sin(phase + 1.5)),
      5.5,
      phase + 1.8,
      palette.outerBase,
      palette.outerMid,
      palette.outerTip
    );
    fillGradientTongue(
      ctx,
      mid + 12,
      foot,
      18,
      54 * (1 + 0.1 * Math.sin(phase + 3.5)),
      6.2,
      phase + 4.0,
      palette.outerBase,
      palette.outerMid,
      palette.outerTip
    );
    fillGradientTongue(
      ctx,
      mid,
      foot,
      31,
      84 * rise,
      8.5,
      phase,
      palette.outerBase,
      palette.outerMid,
      palette.outerTip
    );

    // Inner luminous warm honey-gold tongues
    fillGradientTongue(
      ctx,
      mid - 9,
      foot - 2,
      11.5,
      30 * (1 + 0.08 * Math.sin(phase + 2.1)),
      4.2,
      phase + 1.9,
      palette.innerBase,
      palette.innerMid,
      palette.innerTip
    );
    fillGradientTongue(
      ctx,
      mid + 9,
      foot - 2,
      11,
      34 * (1 + 0.08 * Math.sin(phase + 4.1)),
      4.5,
      phase + 4.2,
      palette.innerBase,
      palette.innerMid,
      palette.innerTip
    );
    fillGradientTongue(
      ctx,
      mid,
      foot - 2.5,
      18.5,
      56 * rise,
      6.2,
      phase + 0.15,
      palette.innerBase,
      palette.innerMid,
      palette.innerTip
    );

    // Soft cream-gold heart right near the base
    blob(ctx, mid + Math.sin(phase) * 2.2, foot - 15, 11, palette.coreRgb, 0.34);

    // Feathered foot fade so stamps settle naturally into the smouldering bed or fuselage
    ctx.globalCompositeOperation = 'destination-out';
    const fade = ctx.createLinearGradient(0, foot - 24, 0, FLAME_H);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fade.addColorStop(0.72, 'rgba(0, 0, 0, 0.85)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, foot - 24, FLAME_W, FLAME_H);
    ctx.globalCompositeOperation = 'source-over';

    // Delicate detached rising flame wisp
    const t = frame / FLAME_FRAMES;
    ctx.globalAlpha = 0.55 * (1 - t);
    fillGradientTongue(
      ctx,
      mid + 5 + 4.5 * Math.sin(phase),
      38 - t * 20,
      6.5 * (1 - t * 0.55),
      15 * (1 - t * 0.45),
      2.6,
      phase,
      palette.innerMid,
      palette.innerMid,
      palette.innerTip
    );
  });
}

function paintBed(palette: FirePalette, variant: number): HTMLCanvasElement {
  return paint(BED_SIZE, BED_SIZE, (ctx) => {
    const c = BED_SIZE / 2;
    const rnd = (i: number): number => noise(variant * 97 + i);

    // Soft ragged soot & char base (muted so bullets above remain high-contrast)
    for (let i = 0; i < 22; i += 1) {
      const a = i * GOLDEN_ANGLE + rnd(i);
      const d = BED_RADIUS * 0.86 * Math.sqrt((i + 0.5) / 22);
      blob(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d, 22 + rnd(i + 40) * 16, palette.char, 0.3);
    }

    // Subtle translucent smouldering ring with clearer center so enemy shots pop cleanly
    const ring = ctx.createRadialGradient(c, c, BED_RADIUS * 0.15, c, c, BED_RADIUS * 1.03);
    ring.addColorStop(0, `rgba(${palette.coal}, 0.22)`);
    ring.addColorStop(0.68, `rgba(${palette.coal}, 0.34)`);
    ring.addColorStop(0.88, `rgba(${palette.glow}, 0.32)`);
    ring.addColorStop(1, `rgba(${palette.coal}, 0)`);
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(c, c, BED_RADIUS * 1.03, 0, Math.PI * 2);
    ctx.fill();

    // Scattered warm ember coals (lighter & more organic than a solid bright disc)
    for (let i = 0; i < 24; i += 1) {
      const a = i * GOLDEN_ANGLE + rnd(i + 80) * 0.85;
      const frac = 0.25 + 0.65 * Math.sqrt((i + 0.5) / 24);
      const d = BED_RADIUS * frac;
      const x = c + Math.cos(a) * d;
      const y = c + Math.sin(a) * d;
      const r = 7 + rnd(i + 120) * 11;
      blob(ctx, x, y, r, palette.coal, 0.36);
      blob(ctx, x + 0.8, y + 0.8, r * 0.48, palette.glow, 0.42 - frac * 0.12);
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
          blob(ctx, 32 + Math.cos(i * 1.05) * 10, 32 + Math.sin(i * 1.05) * 9, 18, palette.char, 0.24);
        }
      }),
    };
    artCache.set(palette, art);
  }
  return art;
}

/**
 * Stamps a single pre-painted animated flame tongue anchored at `(x, y)` (pointing along `-Y`
 * when `angle = 0`). Shared with burning-enemy rendering so aircraft fires match the painterly
 * fire art at minimal per-frame cost.
 */
export function drawPainterlyFlameStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  widthScale: number,
  angle: number,
  time: number,
  seed: number,
  alpha: number,
  overcharged = false
): void {
  if (alpha <= 0.01) return;
  const art = getArt(overcharged ? JADE : AMBER);
  const vary = noise(seed * 17.3);
  const frame = Math.floor(time * (10 + vary * 3.5) + vary * 97) % FLAME_FRAMES;
  const w = height * (FLAME_W / FLAME_H) * widthScale;
  const footOffset = height * (FLAME_FOOT / FLAME_H);

  ctx.save();
  ctx.translate(x, y);
  if (angle !== 0) ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(art.flames[frame], -w * 0.5, footOffset - height, w, height);
  ctx.restore();
}

/** Stamps a soft pre-painted feathered charcoal smoke puff at `(x, y)`. */
export function drawSoftBurnSmoke(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  const art = getArt(AMBER);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(art.smoke, x - size * 0.5, y - size * 0.5, size, size);
  ctx.restore();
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
  const presence = Math.min(1, z.age / 0.1) * Math.min(1, left / 0.45);
  if (presence <= 0.01) return null;
  const spread = 1 - (1 - Math.min(1, z.age / 0.26)) ** 3;
  return {
    palette: z.overcharged ? JADE : AMBER,
    r: z.radius * (0.52 + 0.48 * spread),
    presence,
    fuel: Math.min(1, left / 0.85),
  };
}

/** How much fire burns on this spot, 1 for a lone fire. Stacked flames are dimmed so the sky stays readable. */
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
    const crowd = getCrowding(world, z);
    const size = (fire.r / BED_RADIUS) * BED_SIZE;
    const pulse = 0.92 + 0.08 * Math.sin(world.totalTime * 4.2 + z.seed);
    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.save();
    ctx.rotate(z.seed);
    ctx.globalAlpha = (opacity * fire.presence * pulse * (0.46 + 0.36 * fire.fuel)) / crowd ** 0.55;
    ctx.drawImage(art.beds[Math.floor(z.seed) % BED_VARIANTS], -size / 2, -size / 2, size, size);
    ctx.restore();

    // Subtle charcoal wisps drifting lazily off the patch
    for (let s = 0; s < 3; s += 1) {
      const t = (world.totalTime * 0.34 + z.seed * 0.31 + s / 3) % 1;
      const w = fire.r * (0.5 + t * 0.52);
      const x = Math.sin(z.seed + s * 2.4) * fire.r * 0.48 + t * fire.r * 0.14;
      ctx.globalAlpha = (opacity * fire.presence * Math.sin(t * Math.PI) * 0.34) / crowd ** 0.5;
      ctx.drawImage(art.smoke, x - w / 2, -fire.r * (0.28 + t * 0.85) - w / 2, w, w);
    }

    // Player setting: a green outline around everything friendly
    if (world.projectileOutlines) {
      ctx.globalAlpha = 0.52 * fire.presence * Math.max(0.45, opacity);
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, fire.r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Painterly flames and drifting ember sparks at the given strength (0–1). */
export function renderFireZoneFlames(ctx: CanvasRenderingContext2D, world: EngineWorldState, strength: number): void {
  const opacity = world.playerProjectileOpacity;
  const now = world.totalTime;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const z = world.fireZones[i];
    const fire = z.active ? readFire(z) : null;
    if (!fire) continue;
    const art = getArt(fire.palette);
    const { r } = fire;
    const crowd = getCrowding(world, z);
    const count = Math.round(6 + z.radius / 13);
    const baseAlpha = (opacity * fire.presence * strength) / crowd ** 1.05;
    ctx.save();
    ctx.translate(z.x, z.y);

    // Layer painterly flame tongues in normal source-over blending (no blinding additive white-out)
    ctx.globalCompositeOperation = 'source-over';
    for (let k = 0; k < count; k += 1) {
      const vary = noise(k + Math.floor(z.seed * 10));
      // Place ~65% of flames around an organic burning rim and ~35% softly inside to keep center readable
      const isRim = k % 3 !== 0;
      const angle = k * GOLDEN_ANGLE + z.seed * 1.7 + (vary - 0.5) * 0.35;
      const radialFrac = isRim ? 0.58 + vary * 0.3 : 0.14 + vary * 0.38;
      const x = Math.cos(angle) * r * radialFrac;
      const y = Math.sin(angle) * r * radialFrac * 0.86;

      const rimScale = isRim ? 0.85 : 0.96;
      const h = (22 + r * 0.36) * (0.58 + vary * 0.38) * rimScale * (0.35 + 0.65 * fire.fuel);
      const w = h * (FLAME_W / FLAME_H) * (1.1 + vary * 0.3);
      const frame = Math.floor(now * (9.5 + vary * 3.2) + vary * 97) % FLAME_FRAMES;
      const footY = y + h * (FLAME_FOOT / FLAME_H);
      ctx.globalAlpha = baseAlpha * (isRim ? 0.92 : 0.72);
      ctx.drawImage(art.flames[frame], x - w / 2, footY - h, w, h);
    }

    // Gentle warm rising ember sparks (screen-blended so they twinkle softly without blowing out)
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = fire.palette.spark;
    const sparks = Math.round(3 + z.radius / 18);
    for (let k = 0; k < sparks; k += 1) {
      const t = (now * (0.58 + (k % 3) * 0.18) + z.seed * 0.23 + k / sparks) % 1;
      const x = Math.cos(k * GOLDEN_ANGLE + z.seed) * r * 0.66 + Math.sin(t * 5.2 + k * 1.8) * 6;
      const y = Math.sin(k * GOLDEN_ANGLE + z.seed) * r * 0.48 - t * (22 + r * 0.55);
      const size = 1.75 * (1 - t * 0.55);
      ctx.globalAlpha = baseAlpha * 0.85 * Math.sin(t * Math.PI);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
