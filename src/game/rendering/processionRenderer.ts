import { getStrikeColumns, getStrikeIn } from '../engine/processionHazard';
import type { EngineWorldState } from '../engineState';

/**
 * The next columns to strike are filled, ruled at the sides and close in from both ends as their
 * beat comes. The ones after them only show two short ticks at the edges of the sky.
 */
export function renderProcessions(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const { minY, maxY } = world.arenaBounds;
  const height = maxY - minY;
  for (const h of world.processions) {
    let marked = 0;
    ctx.save();
    for (let n = 0; n < h.strikeCount && marked < 2; n += 1) {
      const wait = getStrikeIn(h, n);
      if (wait < -h.strikeSec) continue;
      const { xs, width } = getStrikeColumns(world, h, n);

      if (wait <= 0) {
        const fade = 1 + wait / h.strikeSec / 2;
        for (const x of xs) {
          ctx.fillStyle = `rgba(245, 176, 65, ${(0.6 * fade).toFixed(3)})`;
          ctx.fillRect(x, minY, width, height);
          ctx.fillStyle = `rgba(255, 251, 235, ${(0.85 * fade).toFixed(3)})`;
          ctx.fillRect(x + width * 0.2, minY, width * 0.6, height);
        }
        continue;
      }

      marked += 1;
      if (marked === 1) {
        const near = 1 - Math.min(1, wait / (n === 0 ? h.warnSec : h.beatSec));
        const reach = (height / 2) * near;
        for (const x of xs) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.10)';
          ctx.fillRect(x, minY, width, height);
          ctx.fillStyle = 'rgba(253, 224, 71, 0.20)';
          ctx.fillRect(x, minY, width, reach);
          ctx.fillRect(x, maxY - reach, width, reach);
          ctx.strokeStyle = `rgba(253, 224, 71, ${(0.55 + near * 0.45).toFixed(3)})`;
          ctx.lineWidth = 2 + near * 2;
          ctx.strokeRect(x + 2, minY + 2, width - 4, height - 4);
          // Arrowheads ride the two closing edges, so the beat reads without colour.
          ctx.fillStyle = '#FFF7D6';
          const mid = x + width / 2;
          for (const [y, dir] of [[minY + reach, 1], [maxY - reach, -1]] as const) {
            ctx.beginPath();
            ctx.moveTo(mid - 16, y - dir * 12);
            ctx.lineTo(mid + 16, y - dir * 12);
            ctx.lineTo(mid, y + dir * 4);
            ctx.closePath();
            ctx.fill();
          }
        }
      } else {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
        for (const x of xs) {
          ctx.fillRect(x + width * 0.25, minY + 6, width * 0.5, 5);
          ctx.fillRect(x + width * 0.25, maxY - 11, width * 0.5, 5);
        }
      }
    }
    ctx.restore();
  }
}
