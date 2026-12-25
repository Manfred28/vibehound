/**
 * Turning frames for the player's planes.
 *
 * Each plane is painted once, level, from above. These functions roll that painting around its
 * fuselage: the dropping wing gets shorter, narrower and darker, the rising wing the opposite,
 * and the fuselage leans over the wings.
 */

/** Roll of each frame from full left bank to full right bank, in degrees. */
export const BANK_FRAME_ROLLS_DEG = [-42, -22, 0, 22, 42] as const;

export interface PixelImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** How much nearer or farther a wingtip looks at full roll. */
const PERSPECTIVE = 0.34;
/** How far the fuselage stands above the wings, as a share of the wingspan. */
const FUSELAGE_HEIGHT = 0.045;
const FUSELAGE_HALF_WIDTH = 0.12;
/** The wings sit a little ahead of the middle of the painting. */
const WING_LINE = 0.42;

/** Frame to draw for a bank of -1 (left) to 1 (right). */
export function bankFrameIndex(bank: number, frameCount: number): number {
  const t = (Math.max(-1, Math.min(1, bank)) + 1) / 2;
  return Math.round(t * (frameCount - 1));
}

/** Sideways speed as the pilot feels it, -1 (sliding left) to 1 (sliding right). */
export function bankFromMotion(vx: number, vy: number, aimAngle: number): number {
  const sideways = vy * Math.cos(aimAngle) - vx * Math.sin(aimAngle);
  return Math.max(-1, Math.min(1, sideways / 280));
}

/** Rolls a level top-down painting. Positive degrees drop the right wing. Size is unchanged. */
export function rollSprite(src: PixelImage, rollDeg: number): PixelImage {
  const { width: w, height: h } = src;
  const out = new Uint8ClampedArray(w * h * 4);
  const roll = (rollDeg * Math.PI) / 180;
  const sin = Math.sin(roll);
  const cos = Math.cos(roll);
  const mid = (w - 1) / 2;
  const wingY = h * WING_LINE;

  const depthScale = (x: number) => 1 - PERSPECTIVE * sin * ((x - mid) / (w / 2)) * 0.5;
  const project = (x: number) => {
    const off = x - mid;
    const across = Math.abs(off) / (w * FUSELAGE_HALF_WIDTH);
    const lift = across < 1 ? Math.cos((across * Math.PI) / 2) ** 2 * w * FUSELAGE_HEIGHT : 0;
    return mid + off * cos * depthScale(x) + lift * sin;
  };

  let col = 0;
  for (let ox = 0; ox < w; ox += 1) {
    // `project` only ever increases, so the matching source column is found by walking forward.
    if (ox < project(0) || ox > project(w - 1)) continue;
    while (col < w - 2 && project(col + 1) < ox) col += 1;
    const from = project(col);
    const to = project(col + 1);
    const sx = col + Math.max(0, Math.min(1, (ox - from) / Math.max(1e-6, to - from)));
    const scale = depthScale(sx);
    const light = 1 - sin * ((sx - mid) / (w / 2)) * 0.6;
    const x0 = Math.min(w - 2, Math.floor(sx));
    const fx = sx - x0;

    for (let oy = 0; oy < h; oy += 1) {
      const sy = wingY + (oy - wingY) / scale;
      if (sy < 0 || sy > h - 1) continue;
      const y0 = Math.min(h - 2, Math.floor(sy));
      const fy = sy - y0;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let k = 0; k < 4; k += 1) {
        const dx = k & 1;
        const dy = k >> 1;
        const i = ((y0 + dy) * w + x0 + dx) * 4;
        const weight = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * src.data[i + 3];
        r += src.data[i] * weight;
        g += src.data[i + 1] * weight;
        b += src.data[i + 2] * weight;
        a += weight;
      }
      if (a <= 0) continue;
      const o = (oy * w + ox) * 4;
      out[o] = (r / a) * light;
      out[o + 1] = (g / a) * light;
      out[o + 2] = (b / a) * light;
      out[o + 3] = a;
    }
  }
  return { data: out, width: w, height: h };
}
