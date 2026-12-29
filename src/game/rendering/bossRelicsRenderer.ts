/** What boss relics put in the air (`relics/bossRelics.ts`). Cool colours: these are the player's. */
import type { EngineWorldState } from '../engineState';
import { BALL_RADIUS, LANTERN_RADIUS, LANTERN_SEC } from '../relics/bossRelics';

function renderBall(ctx: CanvasRenderingContext2D, x: number, y: number, spin: number): void {
  ctx.save();
  ctx.translate(x, y);

  // Subtle cool-teal motion halo
  const halo = ctx.createRadialGradient(0, 0, BALL_RADIUS * 0.4, 0, 0, BALL_RADIUS + 10);
  halo.addColorStop(0, 'rgba(34, 211, 238, 0.28)');
  halo.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, BALL_RADIUS + 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(spin);
  const sphereGrad = ctx.createRadialGradient(-BALL_RADIUS * 0.3, -BALL_RADIUS * 0.3, 3, 0, 0, BALL_RADIUS);
  sphereGrad.addColorStop(0, '#38BDF8');
  sphereGrad.addColorStop(0.55, '#0E7490');
  sphereGrad.addColorStop(1, '#083344');
  ctx.fillStyle = sphereGrad;
  ctx.strokeStyle = '#0B1324';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.clip();
  ctx.lineWidth = 2.6;
  for (const [tilt, color] of [[0, '#67E8F9'], [1.1, '#22D3EE'], [2.2, '#CFFAFE']] as const) {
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

  // Non-rotating specular sheen so the spinning ball reads as a 3D orb
  const sheen = ctx.createRadialGradient(-BALL_RADIUS * 0.35, -BALL_RADIUS * 0.35, 1, 0, 0, BALL_RADIUS);
  sheen.addColorStop(0, 'rgba(236, 254, 255, 0.42)');
  sheen.addColorStop(0.45, 'rgba(236, 254, 255, 0)');
  sheen.addColorStop(1, 'rgba(2, 6, 23, 0.45)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(0, 0, BALL_RADIUS - 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderLantern(ctx: CanvasRenderingContext2D, x: number, y: number, left: number): void {
  const burnt = Math.max(0, Math.min(1, 1 - left / LANTERN_SEC));
  ctx.save();
  ctx.translate(x, y);

  // Soft bioluminescent sea-lantern halo
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 74);
  glow.addColorStop(0, 'rgba(240, 253, 250, 0.82)');
  glow.addColorStop(0.35, 'rgba(45, 212, 191, 0.36)');
  glow.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();

  // Outer perimeter ring + expanding detonation tide ring
  ctx.strokeStyle = 'rgba(153, 246, 228, 0.24)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, LANTERN_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(153, 246, 228, 0.72)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, LANTERN_RADIUS * burnt, 0, Math.PI * 2);
  ctx.stroke();

  // Top brass hanging ring bail
  ctx.strokeStyle = '#EAB308';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -18.5, 4.2, 0, Math.PI * 2);
  ctx.stroke();

  // Glass lantern chamber (curved Fresnel mantle)
  const glassGrad = ctx.createRadialGradient(0, 0, 1.5, 0, 0, 13);
  glassGrad.addColorStop(0, '#FFFFFF');
  glassGrad.addColorStop(0.42, '#99F6E4');
  glassGrad.addColorStop(0.82, '#14B8A6');
  glassGrad.addColorStop(1, '#0F766E');
  ctx.fillStyle = glassGrad;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-8.5, -10);
  ctx.quadraticCurveTo(-10.5, 0, -8.5, 10);
  ctx.lineTo(8.5, 10);
  ctx.quadraticCurveTo(10.5, 0, 8.5, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright pulsing wick flame core
  const flameScale = 0.85 + burnt * 0.45;
  ctx.fillStyle = '#F0FDFA';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 3.4 * flameScale, 5.4 * flameScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vertical brass protective cage ribs
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.6;
  for (const cx of [-4.6, 0, 4.6]) {
    ctx.beginPath();
    ctx.moveTo(cx, -10);
    ctx.lineTo(cx, 10);
    ctx.stroke();
  }

  // Domed riveted brass chimney hood
  const brassGrad = ctx.createLinearGradient(-12, 0, 12, 0);
  brassGrad.addColorStop(0, '#78350F');
  brassGrad.addColorStop(0.45, '#FDE68A');
  brassGrad.addColorStop(1, '#B45309');
  ctx.fillStyle = brassGrad;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-11.5, -9.5);
  ctx.quadraticCurveTo(0, -19, 11.5, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Weighted brass lantern base collar
  ctx.beginPath();
  ctx.roundRect(-11.5, 9.5, 23, 5.2, 2);
  ctx.fill();
  ctx.stroke();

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
