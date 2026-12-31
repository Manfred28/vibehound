import { getStrikeIn, getStrikeStrips } from '../engine/processionHazard';
import type { EngineWorldState } from '../engineState';

/**
 * The next strips to strike are filled, ruled at the sides and close in from both ends as their
 * beat comes. The ones after them only show two short ticks at the edges of the sky.
 */
export function renderProcessions(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  for (const h of world.processions) {
    let marked = 0;
    ctx.save();
    for (let n = 0; n < h.strikes.length && marked < 2; n += 1) {
      const wait = getStrikeIn(h, n);
      if (wait < -h.strikeSec) continue;
      if (wait > 0) marked += 1;
      const near = 1 - Math.min(1, wait / (n === 0 ? h.warnSec : h.beatSec));
      for (const strip of getStrikeStrips(world, h, n)) {
        ctx.save();
        // Drawn as a column either way: a row is a column lying on its side.
        const lying = h.strikes[n].axis === 'row';
        ctx.translate(strip.x, strip.y + (lying ? strip.h : 0));
        if (lying) ctx.rotate(-Math.PI / 2);
        const width = lying ? strip.h : strip.w;
        const height = lying ? strip.w : strip.h;
        if (wait <= 0) drawStrike(ctx, width, height, 1 + wait / h.strikeSec / 2);
        else if (marked === 1) drawNext(ctx, width, height, near);
        else {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
          ctx.fillRect(width * 0.25, 6, width * 0.5, 5);
          ctx.fillRect(width * 0.25, height - 11, width * 0.5, 5);
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

function drawStrike(ctx: CanvasRenderingContext2D, width: number, height: number, fade: number): void {
  ctx.fillStyle = `rgba(245, 176, 65, ${(0.6 * fade).toFixed(3)})`;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = `rgba(255, 251, 235, ${(0.85 * fade).toFixed(3)})`;
  ctx.fillRect(width * 0.2, 0, width * 0.6, height);
}

function drawNext(ctx: CanvasRenderingContext2D, width: number, height: number, near: number): void {
  const reach = (height / 2) * near;
  ctx.fillStyle = 'rgba(253, 224, 71, 0.10)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(253, 224, 71, 0.20)';
  ctx.fillRect(0, 0, width, reach);
  ctx.fillRect(0, height - reach, width, reach);
  ctx.strokeStyle = `rgba(253, 224, 71, ${(0.55 + near * 0.45).toFixed(3)})`;
  ctx.lineWidth = 2 + near * 2;
  ctx.strokeRect(2, 2, width - 4, height - 4);
  // Arrowheads ride the two closing edges, so the beat reads without colour.
  ctx.fillStyle = '#FFF7D6';
  const mid = width / 2;
  for (const [y, dir] of [[reach, 1], [height - reach, -1]] as const) {
    ctx.beginPath();
    ctx.moveTo(mid - 16, y - dir * 12);
    ctx.lineTo(mid + 16, y - dir * 12);
    ctx.lineTo(mid, y + dir * 4);
    ctx.closePath();
    ctx.fill();
  }
}
