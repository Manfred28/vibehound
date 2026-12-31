/** Young Nyx's plane in Buster's Last Flight: the same Post biplane as his, painted plum. */
import { bankFrameIndex, bankFromMotion } from '../bankFrames';
import type { Wingmate } from '../engine/wingmate';
import type { UnitSpriteAsset } from '../sprites';
import { drawMuzzleFlash, drawSpinningPropBlur } from '../unitAnimations';

const PLANE_WIDTH = 64;
const SCARF = '#D8B4FE';

const plumCopies = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

/** Repaints the red of Barnaby's plane. Brass, cream and ink stay as they are. */
function getPlumCopy(source: HTMLCanvasElement): HTMLCanvasElement {
  const known = plumCopies.get(source);
  if (known) return known;
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  const ctx = copy.getContext('2d', { willReadFrequently: true });
  if (!ctx) return source;
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, copy.width, copy.height);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    if (px[i + 3] === 0 || r < 50 || r < g * 1.75 || r < b * 1.5) continue;
    px[i] = r * 0.62;
    px[i + 1] = g * 0.75 + r * 0.05;
    px[i + 2] = Math.min(255, r * 0.88 + b * 0.2);
  }
  ctx.putImageData(image, 0, 0);
  plumCopies.set(source, copy);
  return copy;
}

function drawTracers(ctx: CanvasRenderingContext2D, mate: Wingmate): void {
  for (const t of mate.tracers) {
    const tailX = t.x - t.vx * 0.022;
    const tailY = t.y - t.vy * 0.022;
    for (const [color, width] of [['#3B0764', 5], [SCARF, 2.6]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
    }
  }
}

function drawScarf(ctx: CanvasRenderingContext2D, time: number): void {
  const wave = Math.sin(time * 11) * 6;
  for (const [color, width] of [['#1A1412', 4.6], [SCARF, 2.6]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(wave * 0.6, 22, wave, 40);
    ctx.stroke();
  }
}

export function renderWingmate(
  ctx: CanvasRenderingContext2D,
  mate: Wingmate,
  sprite: UnitSpriteAsset,
  time: number
): void {
  if (mate.gone) return;
  ctx.save();
  ctx.lineCap = 'round';
  drawTracers(ctx, mate);
  if (sprite.ready) {
    const frame = sprite.frames?.[
      bankFrameIndex(bankFromMotion(mate.vx, mate.vy, mate.aimAngle), sprite.frames.length)
    ];
    const height = PLANE_WIDTH * (sprite.height / sprite.width);
    const scale = height / Math.max(1, sprite.height);
    const w = frame ? Math.min(PLANE_WIDTH * 1.28, frame.width * scale) : PLANE_WIDTH;
    const h = frame ? frame.height * scale : height;
    const recoil = Math.min(1, mate.recoil / 0.11);
    ctx.translate(mate.x, mate.y);
    // The painting faces up.
    ctx.rotate(mate.aimAngle + Math.PI / 2);
    ctx.translate(0, recoil * recoil * 3);
    drawScarf(ctx, time);
    const nose = -h * sprite.pivotY;
    drawSpinningPropBlur(ctx, 0, nose + 5, 12, time, 1.7, 56);
    ctx.drawImage(getPlumCopy(frame ? frame.canvas : sprite.canvas), -w * sprite.pivotX, nose, w, h);
    ctx.save();
    ctx.translate(0, nose + 2);
    ctx.scale(1, -1);
    drawMuzzleFlash(ctx, 0, 0, recoil, SCARF, 8);
    ctx.restore();
  }
  ctx.restore();
}
