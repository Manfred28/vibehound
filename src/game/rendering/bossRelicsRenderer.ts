/** What boss relics put in the air (`relics/bossRelics.ts`). Cool colours: these are the player's. */
import type { EngineWorldState } from '../engineState';
import { BALL_RADIUS, LANTERN_RADIUS, LANTERN_SEC } from '../relics/bossRelics';

function renderBall(ctx: CanvasRenderingContext2D, x: number, y: number, spin: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = '#0E7490';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.clip();
  ctx.lineWidth = 3;
  for (const [tilt, color] of [[0, '#67E8F9'], [1.1, '#22D3EE'], [2.2, '#A5F3FC']] as const) {
    ctx.save();
    ctx.rotate(tilt);
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (const offset of [-24, -8, 8, 24]) {
      ctx.moveTo(-BALL_RADIUS, offset);
      ctx.quadraticCurveTo(0, offset - 16, BALL_RADIUS, offset);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function renderLantern(ctx: CanvasRenderingContext2D, x: number, y: number, left: number): void {
  const burnt = 1 - left / LANTERN_SEC;
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 70);
  glow.addColorStop(0, 'rgba(240, 253, 250, 0.9)');
  glow.addColorStop(0.35, 'rgba(94, 234, 212, 0.45)');
  glow.addColorStop(1, 'rgba(94, 234, 212, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 70, 0, Math.PI * 2);
  ctx.fill();
  // The ring fills out to the size of the burst.
  ctx.strokeStyle = 'rgba(153, 246, 228, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, LANTERN_RADIUS * burnt, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#F0FDFA';
  ctx.strokeStyle = '#0F172A';
  ctx.beginPath();
  ctx.rect(-8, -10, 16, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#D9A443';
  ctx.fillRect(-11, -14, 22, 5);
  ctx.fillRect(-11, 9, 22, 5);
  ctx.restore();
}

function renderWeb(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(237, 233, 254, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  for (const ring of [0.45, 0.8]) {
    for (let i = 0; i <= 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * radius * ring;
      const py = Math.sin(a) * radius * ring;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function renderBossRelics(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const { balls, lantern } = world.bossRelics;
  for (const e of world.enemies) {
    if ((e.webbedTimer ?? 0) > 0) renderWeb(ctx, e.x, e.y, e.radius + 12);
  }
  for (const ball of balls) renderBall(ctx, ball.x, ball.y, ball.age * 6);
  if (lantern) renderLantern(ctx, lantern.x, lantern.y, lantern.left);
}
