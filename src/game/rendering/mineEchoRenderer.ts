/** A clock hand running round to the second blast of a mine (`relics/twinMainspring.ts`). */
import type { EngineWorldState } from '../engineState';
import { MINE_ECHO_DELAY_SEC } from '../relics/twinMainspring';

export function renderMineEchoes(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  if (world.mineEchoes.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = Math.max(0.45, world.playerProjectileOpacity) * 0.7;
  for (const { x, y, radius, left } of world.mineEchoes) {
    const done = 1 - left / MINE_ECHO_DELAY_SEC;
    const dial = Math.min(26, radius * 0.3);
    const hand = -Math.PI / 2 + done * Math.PI * 2;
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, dial, -Math.PI / 2, hand);
    ctx.stroke();
    ctx.strokeStyle = '#FCE19D';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(hand) * dial * 0.8, y + Math.sin(hand) * dial * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}
