import { createWallBounceForecast, forecastWallBounce } from '../engine/bulletBounce';
import { ENEMY_BULLET_CAP, type EnemyBullet, type EngineWorldState } from '../engineState';

/** Wall marks appear this long before the bounce. Aimed bank shots show theirs from launch. */
export const BOUNCE_WARNING_SEC = 1.5;
/** Dense volleys only mark the walls for the shots about to land. */
export const MAX_VOLLEY_WALL_MARKS = 4;

const LIGHT = '#FEF3C7';
const DARK = 'rgba(12, 8, 14, 0.85)';

const forecast = createWallBounceForecast();
const soonestIndex = new Int32Array(MAX_VOLLEY_WALL_MARKS);
const soonestTime = new Float64Array(MAX_VOLLEY_WALL_MARKS);

/** Return to Sender bounces every bullet, so there a marker would say nothing. */
function markersApply(world: EngineWorldState): boolean {
  return !world.activeEncounter?.flight?.bulletsReturn;
}

/** Two turning brackets around any enemy shot that still has a bounce left. */
export function renderBounceBrackets(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  b: EnemyBullet,
  index: number
): void {
  if (b.bouncesRemaining <= 0 || !markersApply(world)) return;
  const r = Math.max(11, b.radius + 6);
  const turn = world.totalTime * 2.2 + index * 0.9;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 0; k < 2; k += 1) {
    const mid = turn + k * Math.PI;
    ctx.moveTo(b.x + Math.cos(mid - 0.85) * r, b.y + Math.sin(mid - 0.85) * r);
    ctx.arc(b.x, b.y, r, mid - 0.85, mid + 0.85);
  }
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 5.6;
  ctx.stroke();
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

/** Bar on the wall where the shot in `forecast` lands, and a dashed arrow along its rebound. */
function drawWallMark(ctx: CanvasRenderingContext2D): void {
  const { x, y, hitX, hitY, angle, t } = forecast;
  const urgency = Math.max(0, 1 - t / BOUNCE_WARNING_SEC);
  const half = 16 + urgency * 12;
  const len = 80 + urgency * 50;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tipX = x + cos * len;
  const tipY = y + sin * len;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha *= 0.75 + urgency * 0.25;

  ctx.beginPath();
  if (hitX) {
    ctx.moveTo(x, y - half);
    ctx.lineTo(x, y + half);
  }
  if (hitY) {
    ctx.moveTo(x - half, y);
    ctx.lineTo(x + half, y);
  }
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 7 + urgency * 2;
  ctx.stroke();
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = 3.6 + urgency * 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + cos * 8, y + sin * 8);
  ctx.lineTo(tipX, tipY);
  ctx.setLineDash([9, 7]);
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 4.6;
  ctx.stroke();
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(tipX - Math.cos(angle - 0.6) * 11, tipY - Math.sin(angle - 0.6) * 11);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX - Math.cos(angle + 0.6) * 11, tipY - Math.sin(angle + 0.6) * 11);
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}

/** Marks where enemy shots are about to bounce and which way they will leave. */
export function renderBounceWallMarks(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  if (!markersApply(world)) return;
  let count = 0;

  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active || !forecastWallBounce(world, b, forecast)) continue;
    if (b.isBankShot) {
      drawWallMark(ctx);
      continue;
    }
    const t = forecast.t;
    if (t > BOUNCE_WARNING_SEC) continue;

    let slot = count;
    while (slot > 0 && soonestTime[slot - 1] > t) slot -= 1;
    if (slot >= MAX_VOLLEY_WALL_MARKS) continue;
    count = Math.min(MAX_VOLLEY_WALL_MARKS, count + 1);
    for (let k = count - 1; k > slot; k -= 1) {
      soonestTime[k] = soonestTime[k - 1];
      soonestIndex[k] = soonestIndex[k - 1];
    }
    soonestTime[slot] = t;
    soonestIndex[slot] = i;
  }

  for (let k = 0; k < count; k += 1) {
    if (forecastWallBounce(world, world.enemyBullets[soonestIndex[k]], forecast)) drawWallMark(ctx);
  }
}
