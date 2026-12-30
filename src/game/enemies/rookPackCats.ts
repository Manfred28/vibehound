import { soundEngine } from '../audio';
import {
  ENEMY_BULLET_RADII,
  ENEMY_BULLET_SPEED_MULT,
  spawnEnemyBullet,
  type EnemyUnit,
  type EngineWorldState,
  type TwinLinkConduitHazard,
} from '../engineState';
import {
  canStartCardTableAttack,
  CARD_WIRE_MIN_WARN_DIST,
} from '../engine/hazardsSystem';
import { clampArenaX, clampArenaY, isInsideArena } from '../engine/spawnDirector';
import {
  computeHitJolt,
  computeRecoilKinematics,
  computeSpawnScale,
  drawMuzzleFlash,
} from '../unitAnimations';
import { ENEMY_DROP_RATES, getScaledEnemyAttack } from './scaling';
import {
  drawUnitSpriteWithFlash,
  handleMinibossDeathIfApplicable,
  initStandardEdgeSpawn,
} from './shared';
import type { EnemyArchetypeHandler } from './types';

// ==================== ROOK'S PACK (THE BACK ROOM — STAGE 1 PROTOTYPE) ====================

const PARTNER_SLACK_SEC = 2.2;
const PARTNER_WARNING_SEC = 0.7;
const PARTNER_LIVE_SEC = 1.6;
const PARTNER_WIRE_MAX_LEN = 280;
const PARTNER_WIRE_SWEEP_SPEED = 110;
const PARTNER_SHOT_VISIBLE_SPEED = 215;

const BOUNCER_WALL_WARNING_SEC = 1.0;
const BOUNCER_WALL_SPEED = 240;
const BOUNCER_WALL_GAP_HALF = 75; // 150px wide gap
const BOUNCER_WALL_HALF_THICKNESS = 12;
const BOUNCER_WALL_REST_SEC = 6.5;
const BOUNCER_WALL_MAX_SIDE_OFFSET = 320;
const BOUNCER_CARD_INTERVAL_SEC = 2.4;
const BOUNCER_CARD_BURST_GAP_SEC = 0.18;
const BOUNCER_CARD_VISIBLE_SPEED = 195;

const DEALER_LANE_WIDTH = 92;
const DEALER_DEAL_SEC = 0.9;
const DEALER_REVEAL_SEC = 0.6;
const DEALER_STRIKE_SEC = 0.15;
const DEALER_REST_SEC = 4.2;

function clampVal(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function steerOrbitBand(
  e: EnemyUnit,
  world: EngineWorldState,
  dt: number,
  minDist: number,
  maxDist: number,
  maxSpeed: number
): void {
  const p = world.player;
  const dx = e.x - p.x;
  const dy = e.y - p.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const tx = -uy * e.orbitDir;
  const ty = ux * e.orbitDir;

  const mid = (minDist + maxDist) * 0.5;
  let radial = 0;
  if (dist < minDist) {
    radial = Math.min(1, (minDist - dist) / 70);
  } else if (dist > maxDist) {
    radial = -Math.min(1, (dist - maxDist) / 70);
  } else {
    radial = ((mid - dist) / Math.max(1, maxDist - minDist)) * 0.25;
  }

  const ab = world.arenaBounds;
  let wallX = 0;
  let wallY = 0;
  if (e.x < ab.minX + 76) wallX += (ab.minX + 76 - e.x) / 76;
  if (e.x > ab.maxX - 76) wallX -= (e.x - (ab.maxX - 76)) / 76;
  if (e.y < ab.minY + 70) wallY += (ab.minY + 70 - e.y) / 70;
  if (e.y > ab.maxY - 70) wallY -= (e.y - (ab.maxY - 70)) / 70;

  if (Math.hypot(wallX, wallY) > 0.75 && tx * wallX + ty * wallY < -0.3) {
    e.orbitDir *= -1;
  }

  let vx = tx * 0.85 + ux * radial + wallX * 1.1;
  let vy = ty * 0.85 + uy * radial + wallY * 1.1;
  const len = Math.hypot(vx, vy) || 1;
  vx = (vx / len) * maxSpeed;
  vy = (vy / len) * maxSpeed;

  e.vx += (vx - e.vx) * Math.min(1, 5.0 * dt);
  e.vy += (vy - e.vy) * Math.min(1, 5.0 * dt);
  e.x = clampArenaX(world, e.stateTimer, e.x + e.vx * dt, 0.65, 44, e.x);
  e.y = clampArenaY(world, e.stateTimer, e.y + e.vy * dt, 0.65, 44, 44, e.y);
}

function findPartnerWire(world: EngineWorldState, enemyId: number): TwinLinkConduitHazard | undefined {
  return world.twinLinkConduits.find(
    (link) =>
      link.style === 'card_wire' && (link.enemyAId === enemyId || link.enemyBId === enemyId)
  );
}

function isPartnerWired(world: EngineWorldState, enemyId: number): boolean {
  return findPartnerWire(world, enemyId) !== undefined;
}

function pairOrChipPartner(e: EnemyUnit, world: EngineWorldState, act: number): TwinLinkConduitHazard {
  // 1. Prefer the nearest free living Partner.
  let nearestFree: EnemyUnit | null = null;
  let bestFreeDist = Infinity;
  for (const other of world.enemies) {
    if (
      other.id === e.id ||
      other.kind !== 'card_partner' ||
      other.hp <= 0 ||
      other.pendingRemoval ||
      other.stateTimer < 0.25 ||
      isPartnerWired(world, other.id)
    ) {
      continue;
    }
    const d = Math.hypot(other.x - e.x, other.y - e.y);
    if (d < bestFreeDist) {
      bestFreeDist = d;
      nearestFree = other;
    }
  }

  if (nearestFree) {
    const atk = getScaledEnemyAttack('regular_shot', act, e.isElite || nearestFree.isElite);
    const link: TwinLinkConduitHazard = {
      enemyAId: e.id,
      enemyBId: nearestFree.id,
      age: 0,
      telegraphSec: PARTNER_WARNING_SEC,
      damage: atk.damage,
      accuracy: atk.accuracy,
      hitCooldown: 0,
      style: 'card_wire',
      ownerKind: 'card_partner',
      phase: 'slack',
      phaseTimer: 0,
      slackSec: PARTNER_SLACK_SEC,
      warningSec: PARTNER_WARNING_SEC,
      liveSec: PARTNER_LIVE_SEC,
      maxLength: PARTNER_WIRE_MAX_LEN,
      sweepSpeed: PARTNER_WIRE_SWEEP_SPEED,
      hasHitPlayer: false,
      sourceLabel: 'card_partner.wire',
    };
    e.cardShotFired = false;
    nearestFree.cardShotFired = false;
    world.twinLinkConduits.push(link);
    return link;
  }

  // 2. If another Partner is currently solo with a chip in Slack, replace its chip to form a pair.
  let nearestSoloLink: TwinLinkConduitHazard | null = null;
  let bestSoloDist = 560;
  for (const link of world.twinLinkConduits) {
    if (link.style !== 'card_wire' || link.enemyBId >= 0 || link.phase !== 'slack') continue;
    const owner = world.enemies.find(
      (cat) => cat.id === link.enemyAId && cat.hp > 0 && !cat.pendingRemoval
    );
    if (!owner) continue;
    const d = Math.hypot(owner.x - e.x, owner.y - e.y);
    if (d < bestSoloDist) {
      bestSoloDist = d;
      nearestSoloLink = link;
    }
  }

  if (nearestSoloLink) {
    nearestSoloLink.enemyBId = e.id;
    delete nearestSoloLink.chip;
    e.cardShotFired = false;
    return nearestSoloLink;
  }

  // 3. Alone (odd count, lone elite, or guest): toss an unshootable floating poker chip.
  const p = world.player;
  const ab = world.arenaBounds;
  const toPlayerX = p.x - e.x;
  const toPlayerY = p.y - e.y;
  const dist = Math.hypot(toPlayerX, toPlayerY) || 1;
  let perpX = (-toPlayerY / dist) * (e.orbitDir >= 0 ? 1 : -1);
  let perpY = (toPlayerX / dist) * (e.orbitDir >= 0 ? 1 : -1);
  const span = 230;
  let cx = e.x + perpX * span;
  let cy = e.y + perpY * span;
  if (cx < ab.minX + 54 || cx > ab.maxX - 54 || cy < ab.minY + 54 || cy > ab.maxY - 54) {
    perpX = -perpX;
    perpY = -perpY;
    cx = e.x + perpX * span;
    cy = e.y + perpY * span;
  }
  cx = clampVal(cx, ab.minX + 44, ab.maxX - 44);
  cy = clampVal(cy, ab.minY + 44, ab.maxY - 44);

  const atk = getScaledEnemyAttack('regular_shot', act, e.isElite);
  const link: TwinLinkConduitHazard = {
    enemyAId: e.id,
    enemyBId: -1,
    age: 0,
    telegraphSec: PARTNER_WARNING_SEC,
    damage: atk.damage,
    accuracy: atk.accuracy,
    hitCooldown: 0,
    style: 'card_wire',
    ownerKind: 'card_partner',
    phase: 'slack',
    phaseTimer: 0,
    slackSec: PARTNER_SLACK_SEC,
    warningSec: PARTNER_WARNING_SEC,
    liveSec: PARTNER_LIVE_SEC,
    maxLength: PARTNER_WIRE_MAX_LEN,
    sweepSpeed: PARTNER_WIRE_SWEEP_SPEED,
    chip: { x: cx, y: cy, vx: 0, vy: 0 },
    hasHitPlayer: false,
    sourceLabel: 'card_partner.wire',
  };
  e.cardShotFired = false;
  world.twinLinkConduits.push(link);
  return link;
}

/**
 * 1. Card Partner (`card_partner`) — Light, 75 hull in Act 1.
 * Pairs with the nearest free Partner (or throws a floating poker chip when alone).
 * Slack (2.2s, faint harmless wire + 1 aimed shot each) -> Warning (0.7s, taut >= 180px from player)
 * -> Live (1.6s, <= 280px long, sweeps at 110 px/s, 10 damage, hits at most once).
 */
export const cardPartnerHandler: EnemyArchetypeHandler = {
  kind: 'card_partner',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 32 : isElite ? 24 : 18),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1200 : isElite ? 260 : 120),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.card_partner,
  getInitialFireCooldown: () => 99,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) => ({
    ...initStandardEdgeSpawn(world, edge, forcedPos, 175 + Math.random() * 55, anchorBearing),
    extra: {
      cardShotFired: false,
    },
  }),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const { world } = ctx;
    const p = world.player;
    const ab = world.arenaBounds;
    const act = world.activeEncounter?.act ?? 1;

    e.angle = angleToPlayer;
    e.fireCooldown = 99;

    let link = findPartnerWire(world, e.id);
    if (!link && e.stateTimer >= 0.4 && isInsideArena(world, e.x, e.y, 10)) {
      link = pairOrChipPartner(e, world, act);
    }

    if (!link) {
      steerOrbitBand(e, world, dt, 195, 250, 145);
      return 'keep';
    }

    const phase = link.phase ?? 'slack';
    const isA = link.enemyAId === e.id;
    const otherCat =
      link.enemyBId >= 0
        ? world.enemies.find(
            (cat) => cat.id === (isA ? link.enemyBId : link.enemyAId) && cat.hp > 0 && !cat.pendingRemoval
          )
        : undefined;

    if (phase === 'slack') {
      if (otherCat) {
        // Steer pair into a broadside formation ~240px apart, midpoint ~196px from player.
        const mx = (e.x + otherCat.x) * 0.5;
        const my = (e.y + otherCat.y) * 0.5;
        const fromPlayerX = mx - p.x;
        const fromPlayerY = my - p.y;
        const mDist = Math.hypot(fromPlayerX, fromPlayerY) || 1;
        const ux = fromPlayerX / mDist;
        const uy = fromPlayerY / mDist;
        // Desired midpoint around 198px from player, clamped comfortably inside the sky.
        const targetMidX = clampVal(p.x + ux * 198, ab.minX + 120, ab.maxX - 120);
        const targetMidY = clampVal(p.y + uy * 198, ab.minY + 95, ab.maxY - 95);
        // Perpendicular pair axis so wire faces the player cleanly.
        const px = -uy;
        const py = ux;
        // Keep current side order so the two cats don't criss-cross unnecessarily.
        const curDot = (e.x - otherCat.x) * px + (e.y - otherCat.y) * py;
        const side = Math.abs(curDot) > 12 ? (curDot >= 0 ? 1 : -1) : isA ? 1 : -1;
        const halfSpan = 120;
        const tx = clampVal(targetMidX + px * halfSpan * side, ab.minX + 44, ab.maxX - 44);
        const ty = clampVal(targetMidY + py * halfSpan * side, ab.minY + 44, ab.maxY - 44);

        const toTx = tx - e.x;
        const toTy = ty - e.y;
        const toLen = Math.hypot(toTx, toTy);
        const maxSpd = 152;
        const desiredVx = toLen > 6 ? (toTx / toLen) * Math.min(maxSpd, toLen * 3.2) : 0;
        const desiredVy = toLen > 6 ? (toTy / toLen) * Math.min(maxSpd, toLen * 3.2) : 0;
        e.vx += (desiredVx - e.vx) * Math.min(1, 5.5 * dt);
        e.vy += (desiredVy - e.vy) * Math.min(1, 5.5 * dt);
        e.x = clampArenaX(world, e.stateTimer, e.x + e.vx * dt, 0.65, 38, e.x);
        e.y = clampArenaY(world, e.stateTimer, e.y + e.vy * dt, 0.65, 38, 38, e.y);
      } else {
        // Solo with floating poker chip: orbit around 194-224px from player.
        steerOrbitBand(e, world, dt, 194, 224, 138);
      }

      // Filler shot: each Partner fires one aimed shot during Slack.
      if (
        canFire &&
        !e.cardShotFired &&
        (link.phaseTimer ?? 0) >= 0.85 &&
        isInsideArena(world, e.x, e.y, 16)
      ) {
        e.cardShotFired = true;
        const atk = getScaledEnemyAttack('regular_shot', act, e.isElite);
        spawnEnemyBullet(
          world,
          e.x + Math.cos(angleToPlayer) * 18,
          e.y + Math.sin(angleToPlayer) * 18,
          angleToPlayer,
          PARTNER_SHOT_VISIBLE_SPEED / ENEMY_BULLET_SPEED_MULT,
          ENEMY_BULLET_RADII.gold_coin,
          'gold_coin',
          atk,
          5.0,
          undefined,
          undefined,
          false,
          e.kind
        );
        e.recoilTimer = 0.16;
        soundEngine.playRailSnap();
      }
    } else if (phase === 'warning') {
      // Brace taut and glide smoothly to ~184px standoff (never closer than 180px!).
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const desiredDist = CARD_WIRE_MIN_WARN_DIST + 4;
      let vx = 0;
      let vy = 0;
      if (dist > desiredDist + 6) {
        const pull = Math.min(88, (dist - desiredDist) * 2.4);
        vx = (-dx / dist) * pull;
        vy = (-dy / dist) * pull;
      } else if (dist < CARD_WIRE_MIN_WARN_DIST) {
        const push = Math.min(120, (CARD_WIRE_MIN_WARN_DIST - dist) * 5.0);
        vx = (dx / dist) * push;
        vy = (dy / dist) * push;
      }
      e.vx += (vx - e.vx) * Math.min(1, 8.0 * dt);
      e.vy += (vy - e.vy) * Math.min(1, 8.0 * dt);
      const nextX = clampVal(e.x + e.vx * dt, ab.minX + 36, ab.maxX - 36);
      const nextY = clampVal(e.y + e.vy * dt, ab.minY + 36, ab.maxY - 36);
      // Enforce >= 180px distance to player during Warning.
      const ndx = nextX - p.x;
      const ndy = nextY - p.y;
      const nDist = Math.hypot(ndx, ndy) || 1;
      if (nDist < CARD_WIRE_MIN_WARN_DIST) {
        e.x = clampVal(p.x + (ndx / nDist) * CARD_WIRE_MIN_WARN_DIST, ab.minX + 36, ab.maxX - 36);
        e.y = clampVal(p.y + (ndy / nDist) * CARD_WIRE_MIN_WARN_DIST, ab.minY + 36, ab.maxY - 36);
      } else {
        e.x = nextX;
        e.y = nextY;
      }
    } else if (phase === 'live') {
      // Sweep steady broadside at 110 px/s.
      const speed = link.sweepSpeed ?? PARTNER_WIRE_SWEEP_SPEED;
      const svx = (link.sweepDx ?? 0) * speed;
      const svy = (link.sweepDy ?? 1) * speed;
      e.vx = svx;
      e.vy = svy;
      e.x = clampVal(e.x + svx * dt, ab.minX + 34, ab.maxX - 34);
      e.y = clampVal(e.y + svy * dt, ab.minY + 34, ab.maxY - 34);
    }

    return 'keep';
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isElite ? 92 : 70;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);

    // Subtle crimson parlor rim so stand-in art reads as Rook's pack at a glance.
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(hit.jitterX, rec.kickY);
    const bob = 1 + Math.sin(totalTime * 6 + e.id) * 0.03;
    ctx.scale(spawnS * rec.scaleX * hit.scaleX * bob, spawnS * rec.scaleY * hit.scaleY / bob);
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      -drawH * sprite.pivotY,
      drawW,
      drawH,
      e.hitFlash,
      true,
      (e.recoilTimer ?? 0) > 0 ? 2 : 0
    );
    if ((e.recoilTimer ?? 0) > 0.06) {
      drawMuzzleFlash(ctx, 0, drawH * 0.42, 11, '#FDA4AF', (e.recoilTimer ?? 0) / 0.16);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#9F1239';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

function pickCardWallGapCenter(world: EngineWorldState, gapHalfWidth: number): number {
  const ab = world.arenaBounds;
  const p = world.player;
  const minGap = ab.minX + gapHalfWidth + 24;
  const maxGap = ab.maxX - gapHalfWidth - 24;

  // Hold the Line: gap must pass through the active hold zone.
  if (world.holdZone && !world.holdZone.completed) {
    const hz = world.holdZone;
    const jitter = (Math.random() - 0.5) * hz.radius * 0.7;
    return clampVal(hz.x + jitter, minGap, maxGap);
  }

  // Airship Escort: gap must pass through the active escort aura.
  if (world.airshipEscort && !world.airshipEscort.destroyed && !world.airshipEscort.delivered) {
    const esc = world.airshipEscort;
    const leadX = esc.x + Math.min(esc.auraRadius * 0.55, esc.speed * 0.9);
    return clampVal(leadX, minGap, maxGap);
  }

  // Standard fight: centre is at most 320px to the player's side, and far enough (>= 150px)
  // that standing still gets hit while lining up with the gap is always fair (~1.1s needed).
  const lo = Math.max(minGap, p.x - BOUNCER_WALL_MAX_SIDE_OFFSET);
  const hi = Math.min(maxGap, p.x + BOUNCER_WALL_MAX_SIDE_OFFSET);
  const offset = 155 + Math.random() * 145; // [155, 300] <= 320
  const roomRight = hi - p.x;
  const roomLeft = p.x - lo;
  let dir: 1 | -1;
  if (roomRight < 130 && roomLeft >= 130) {
    dir = -1;
  } else if (roomLeft < 130 && roomRight >= 130) {
    dir = 1;
  } else {
    dir = Math.random() < 0.5 ? 1 : -1;
  }
  return clampVal(p.x + dir * offset, lo, hi);
}

/**
 * 2. Card Bouncer (`card_bouncer`) — Heavy, 160 hull in Act 1, armoured.
 * Sweeps a wall of playing cards across the whole sky from top or bottom with one 150px gap.
 * Warning (1.0s) -> Sweep (3.0s at 240 px/s, 13 damage, hits at most once) -> Rest (6.5s, two slow aimed cards every 2.4s).
 */
export const cardBouncerHandler: EnemyArchetypeHandler = {
  kind: 'card_bouncer',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 38 : isElite ? 31 : 25),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1600 : isElite ? 420 : 210),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.card_bouncer,
  getInitialFireCooldown: () => 1.5,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) => ({
    ...initStandardEdgeSpawn(world, edge, forcedPos, 240 + Math.random() * 80, anchorBearing),
    extra: {
      // Initial wall timer shorter than full 6.5s rest so the player sees the card wall promptly.
      dashTimer: 1.6 + Math.random() * 0.7,
      burstShotsLeft: 0,
      burstTimer: 0,
    },
  }),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const { world } = ctx;
    const p = world.player;
    const ab = world.arenaBounds;
    const act = world.activeEncounter?.act ?? 1;

    e.angle = angleToPlayer;
    steerOrbitBand(e, world, dt, 260, 390, 74);

    const hasOwnWall = world.empSqualls.some(
      (sq) => sq.style === 'card_wall' && sq.ownerEnemyId === e.id
    );

    if (hasOwnWall) {
      // Rest (6.5s) starts once the sweeping wall finishes.
      e.dashTimer = BOUNCER_WALL_REST_SEC;
      return 'keep';
    }

    // Tick wall rest countdown.
    e.dashTimer = Math.max(0, (e.dashTimer ?? BOUNCER_WALL_REST_SEC) - dt);

    // Try claiming the shared card-table lock to launch a Card Wall.
    if (
      e.dashTimer <= 0 &&
      isInsideArena(world, e.x, e.y, 14) &&
      canStartCardTableAttack(world)
    ) {
      const distTop = p.y - ab.minY;
      const distBottom = ab.maxY - p.y;
      const fromTop = distTop >= distBottom;
      const gapCenter = pickCardWallGapCenter(world, BOUNCER_WALL_GAP_HALF);
      const atk = getScaledEnemyAttack('heavy_shot', act, e.isElite);

      world.empSqualls.push({
        axis: 'horizontal',
        pos: fromTop ? ab.minY : ab.maxY,
        speed: fromTop ? BOUNCER_WALL_SPEED : -BOUNCER_WALL_SPEED,
        gapCenter,
        gapHalfWidth: BOUNCER_WALL_GAP_HALF,
        age: 0,
        telegraphSec: BOUNCER_WALL_WARNING_SEC,
        halfThickness: BOUNCER_WALL_HALF_THICKNESS,
        damage: atk.damage,
        accuracy: atk.accuracy,
        triggeredPlayer: false,
        style: 'card_wall',
        ownerEnemyId: e.id,
        ownerKind: 'card_bouncer',
        sourceLabel: 'card_bouncer.wall',
      });
      e.dashTimer = BOUNCER_WALL_REST_SEC;
      e.recoilTimer = 0.2;
      soundEngine.playThermalCharge();
      return 'keep';
    }

    // Rest filler: two slow aimed cards every 2.4s.
    if ((e.burstShotsLeft ?? 0) > 0) {
      e.burstTimer = (e.burstTimer ?? 0) - dt;
      if ((e.burstTimer ?? 0) <= 0) {
        const atk = getScaledEnemyAttack('regular_shot', act, e.isElite);
        spawnEnemyBullet(
          world,
          e.x + Math.cos(angleToPlayer) * 24,
          e.y + Math.sin(angleToPlayer) * 24,
          angleToPlayer,
          BOUNCER_CARD_VISIBLE_SPEED / ENEMY_BULLET_SPEED_MULT,
          ENEMY_BULLET_RADII.boss_diamond,
          'boss_diamond',
          atk,
          6.0,
          undefined,
          undefined,
          false,
          e.kind
        );
        e.recoilTimer = 0.16;
        soundEngine.playRailSnap();
        e.burstShotsLeft = (e.burstShotsLeft ?? 1) - 1;
        e.burstTimer = BOUNCER_CARD_BURST_GAP_SEC;
      }
    } else if (canFire) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0 && isInsideArena(world, e.x, e.y, 16)) {
        e.fireCooldown = BOUNCER_CARD_INTERVAL_SEC;
        e.burstShotsLeft = 2;
        e.burstTimer = 0;
      }
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 136 : e.isElite ? 112 : 92;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);

    // Emerald & gold parlor trim ring on stand-in heavy sprite.
    ctx.save();
    ctx.strokeStyle = 'rgba(212, 160, 72, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(hit.jitterX, rec.kickY);
    const breathe = 1 + Math.sin(totalTime * 3.8 + e.id) * 0.025;
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * breathe,
      (spawnS * rec.scaleY * hit.scaleY) / breathe
    );
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      -drawH * sprite.pivotY,
      drawW,
      drawH,
      e.hitFlash,
      true,
      (e.recoilTimer ?? 0) > 0 ? 2 : 0
    );
    if ((e.recoilTimer ?? 0) > 0.06) {
      drawMuzzleFlash(ctx, 0, drawH * 0.44, 14, '#FDE68A', (e.recoilTimer ?? 0) / 0.16);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2, 6);
    ctx.fill();
    ctx.stroke();
  },
};

const DEALER_SUITS = ['♠', '♥', '♦', '♣'] as const;

/**
 * 3. Card Dealer (`card_dealer`) — Sniper, 110 hull in Act 1.
 * Holds 300-400px away and plays three-card monte:
 * Deal (0.9s, three 92px lanes centered on player) -> Reveal (0.6s, 2 fold away, 1 turns over;
 * 60% player's own lane, 40% another) -> Strike (0.15s, 13 damage) -> Rest (4.2s, nothing).
 */
export const cardDealerHandler: EnemyArchetypeHandler = {
  kind: 'card_dealer',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 32 : isElite ? 26 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1400 : isElite ? 360 : 180),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.card_dealer,
  getInitialFireCooldown: () => 99,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) => ({
    ...initStandardEdgeSpawn(world, edge, forcedPos, 310 + Math.random() * 60, anchorBearing),
    extra: {
      dashTimer: 1.3 + Math.random() * 0.6,
    },
  }),

  update(e, ctx, dt, angleToPlayer) {
    const { world } = ctx;
    const p = world.player;
    const act = world.activeEncounter?.act ?? 1;

    e.angle = angleToPlayer;
    e.fireCooldown = 99;
    steerOrbitBand(e, world, dt, 300, 400, 128);

    const hasOwnLanes = world.cardDealerLanes.some((h) => h.ownerEnemyId === e.id);
    if (hasOwnLanes) {
      e.dashTimer = DEALER_REST_SEC;
      return 'keep';
    }

    e.dashTimer = Math.max(0, (e.dashTimer ?? DEALER_REST_SEC) - dt);
    if (
      e.dashTimer <= 0 &&
      isInsideArena(world, e.x, e.y, 14) &&
      canStartCardTableAttack(world)
    ) {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy);
      const dirX = d > 1e-4 ? dx / d : 0;
      const dirY = d > 1e-4 ? dy / d : 1;
      const atk = getScaledEnemyAttack('sniper_shot', act, e.isElite);
      const suitOffset = Math.floor(Math.random() * DEALER_SUITS.length);

      world.cardDealerLanes.push({
        ownerEnemyId: e.id,
        ownerKind: 'card_dealer',
        originX: p.x,
        originY: p.y,
        dirX,
        dirY,
        laneWidth: DEALER_LANE_WIDTH,
        lanes: [-DEALER_LANE_WIDTH, 0, DEALER_LANE_WIDTH].map((offset, idx) => ({
          offset,
          isLive: false,
          suit: DEALER_SUITS[(suitOffset + idx) % DEALER_SUITS.length],
        })),
        age: 0,
        dealSec: DEALER_DEAL_SEC,
        revealSec: DEALER_REVEAL_SEC,
        strikeSec: DEALER_STRIKE_SEC,
        damage: atk.damage,
        accuracy: atk.accuracy,
        revealed: false,
        hasHitPlayer: false,
        sourceLabel: 'card_dealer.lanes',
      });
      e.dashTimer = DEALER_REST_SEC;
      e.recoilTimer = 0.18;
      soundEngine.playRailSnap();
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 116 : e.isElite ? 98 : 80;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);

    // Subtle ivory-gilt collar ring on stand-in sniper sprite.
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 6, totalTime * 1.4, totalTime * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(hit.jitterX, rec.kickY);
    const sway = Math.sin(totalTime * 4.5 + e.id) * 0.04;
    ctx.rotate(sway);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      -drawH * sprite.pivotY,
      drawW,
      drawH,
      e.hitFlash,
      true,
      (e.recoilTimer ?? 0) > 0 ? 2 : 0
    );
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#18181B';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(e.radius + 4, 0);
    ctx.lineTo(-e.radius, -e.radius * 0.8);
    ctx.lineTo(-e.radius * 0.5, 0);
    ctx.lineTo(-e.radius, e.radius * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
};
