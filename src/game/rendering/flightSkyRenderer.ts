import type { EngineWorldState } from '../engineState';
import { BARGE_RADIUS, BARGE_RING, FRONT_CHILL, hasClosedPlate } from '../engine/flightSky';

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, from = 0, to = Math.PI * 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, from, to);
  ctx.stroke();
}

/** The mail barge and its ring, drawn under the fight. */
export function renderFlightGround(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const barge = world.flightSky?.barge;
  if (!barge) return;
  const full = world.activeEncounter?.flight?.barge?.fullHull ?? 1;
  ctx.save();
  ctx.translate(barge.x, barge.y);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.07)';
  ctx.strokeStyle = barge.healLeft > 0 ? 'rgba(134, 239, 172, 0.8)' : 'rgba(203, 178, 120, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, BARGE_RING, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.scale(barge.dir, 1);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#2B180A';
  // Gas bag
  ctx.fillStyle = barge.hitFlash > 0 ? '#FFF7E2' : '#C9A15A';
  ctx.beginPath();
  ctx.ellipse(0, -10, BARGE_RADIUS + 14, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -10, BARGE_RADIUS - 12, 20, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Hold with sacks
  ctx.fillStyle = '#6B3A12';
  ctx.beginPath();
  ctx.moveTo(-34, 14);
  ctx.lineTo(36, 14);
  ctx.lineTo(28, 30);
  ctx.lineTo(-28, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E8D9B0';
  for (const x of [-18, 0, 18]) {
    ctx.beginPath();
    ctx.ellipse(x, 13, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Tail fin
  ctx.fillStyle = '#8E1724';
  ctx.beginPath();
  ctx.moveTo(-52, -10);
  ctx.lineTo(-74, -28);
  ctx.lineTo(-70, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#170E07';
  ctx.fillRect(barge.x - 42, barge.y + 38, 84, 7);
  ctx.fillStyle = barge.hull / full > 0.35 ? '#FBBF24' : '#EF4444';
  ctx.fillRect(barge.x - 41, barge.y + 39, 82 * Math.max(0, barge.hull / full), 5);
}

/** Marks on enemies and the plane that explain the log's rule. */
export function renderFlightMarks(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const sky = world.flightSky;
  const rules = world.activeEncounter?.flight;
  if (!sky || !rules) return;
  const p = world.player;
  ctx.save();
  ctx.lineCap = 'round';

  if (rules.plate) {
    for (const e of world.enemies) {
      if (e.hp <= 0 || !hasClosedPlate(world, e)) continue;
      const sealed = (e.plateLockTimer ?? 0) > 0;
      ctx.lineWidth = 5;
      ctx.strokeStyle = sealed ? '#F8FAFC' : '#94A3B8';
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2 + 0.25;
        ring(ctx, e.x, e.y, e.radius + 9, a, a + Math.PI / 2 - 0.5);
      }
    }
  }

  if (rules.front) {
    for (const e of world.enemies) {
      if (e.hp <= 0 || e.kind.startsWith('boss_')) continue;
      const chill = (e.frozenTimer ?? 0) > 0 ? FRONT_CHILL : (e.rimeTimer ?? 0) > 0 ? (e.rimeStacks ?? 0) : 0;
      for (let i = 0; i < FRONT_CHILL; i += 1) {
        ctx.fillStyle = i < chill ? '#7DD3FC' : 'rgba(15, 23, 42, 0.75)';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.rect(e.x - 22 + i * 11, e.y + e.radius + 10, 9, 5);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  if (rules.engine) {
    const left = sky.engineSec / rules.engine.sec;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(23, 14, 7, 0.6)';
    ring(ctx, p.x, p.y, 40);
    if (left > 0) {
      ctx.strokeStyle = '#FBBF24';
      ring(ctx, p.x, p.y, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    }
  }

  // The ring closes on the plane exactly when the beat falls.
  if (rules.beat && world.enemies.length > 0) {
    const t = Math.max(0, sky.beatTimer) / rules.beat.everySec;
    const bell = sky.beatTimer <= rules.beat.bellSec;
    ctx.lineWidth = bell ? 4 : 2;
    ctx.strokeStyle = bell ? '#FDE047' : 'rgba(253, 230, 138, 0.45)';
    ring(ctx, p.x, p.y, 30 + t * 70);
  }
  ctx.restore();
}
