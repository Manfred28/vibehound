/**
 * The crystal cluster of a Cryo-Spire. A spire carries every shot of its cast, so it grows with
 * them: a bigger core, and side crystals at 2, 4 and 6 shots.
 */
const CORE_GROWTH_PER_SHOT = 0.12;
const CORE_MAX_SCALE = 1.6;

export function spireCoreScale(shots: number): number {
  return Math.min(CORE_MAX_SCALE, 1 + (Math.max(1, shots) - 1) * CORE_GROWTH_PER_SHOT);
}

export function spireSideCrystals(shots: number): number {
  if (shots >= 6) return 6;
  if (shots >= 4) return 4;
  return shots >= 2 ? 2 : 0;
}

/** Draws the side crystals around the origin, pointing outward. The core stamp goes on top. */
export function drawSpireSideCrystals(ctx: CanvasRenderingContext2D, shots: number): void {
  const count = spireSideCrystals(shots);
  const scale = spireCoreScale(shots);
  for (let k = 0; k < count; k += 1) {
    // Every second crystal is shorter, so the cluster reads as grown ice and not as a gear
    const length = (count > 2 && k % 2 === 1 ? 17 : 22) * scale;
    const base = 6 * scale;
    const halfWidth = 3.6 * scale;
    const shoulder = length * 0.62;
    ctx.save();
    ctx.rotate((k / count) * Math.PI * 2 + 0.26);
    ctx.beginPath();
    ctx.moveTo(base, -halfWidth * 0.7);
    ctx.lineTo(shoulder, -halfWidth);
    ctx.lineTo(length, 0);
    ctx.lineTo(shoulder, halfWidth);
    ctx.lineTo(base, halfWidth * 0.7);
    ctx.closePath();
    ctx.fillStyle = '#0284C7';
    ctx.fill();
    // Lit facet
    ctx.beginPath();
    ctx.moveTo(base, -halfWidth * 0.7);
    ctx.lineTo(shoulder, -halfWidth);
    ctx.lineTo(length, 0);
    ctx.lineTo(base, 0);
    ctx.closePath();
    ctx.fillStyle = '#A5F3FC';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(base, -halfWidth * 0.7);
    ctx.lineTo(shoulder, -halfWidth);
    ctx.lineTo(length, 0);
    ctx.lineTo(shoulder, halfWidth);
    ctx.lineTo(base, halfWidth * 0.7);
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  }
}
