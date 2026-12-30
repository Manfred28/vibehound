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
  computePreFireCharge,
  computeRecoilKinematics,
  computeSpawnScale,
  drawMuzzleFlash,
  drawPreFireGlint,
  drawSpinningPropBlur,
} from '../unitAnimations';
import { ENEMY_DROP_RATES, getScaledEnemyAttack } from './scaling';
import {
  drawUnitSpriteWithFlash,
  handleMinibossDeathIfApplicable,
  initStandardEdgeSpawn,
} from './shared';
import type { EnemyArchetypeHandler } from './types';

// ==================== ROOK'S PACK (THE BACK ROOM) ====================

const PARTNER_SLACK_SEC = 2.2;
/** A new wire warns sooner: Partners live about 3s, so most never got to use one. */
const PARTNER_OPENING_SLACK_SEC = 1.0;
const PARTNER_WARNING_SEC = 0.7;
const PARTNER_LIVE_SEC = 1.6;
const PARTNER_WIRE_MAX_LEN = 280;
const PARTNER_ELITE_WIRE_MAX_LEN = 340;
const PARTNER_ELITE_SPIN_RAD_PER_SEC = 0.8;
const PARTNER_WIRE_SWEEP_SPEED = 160;
const PARTNER_SHOT_VISIBLE_SPEED = 215;

const BOUNCER_WALL_WARNING_SEC = 1.0;
const BOUNCER_WALL_SPEED = 240;
const BOUNCER_ACE_SIDE_WALL_SPEED = 320;
const BOUNCER_WALL_GAP_HALF = 75; // 150px wide gap
const BOUNCER_ELITE_WALL_DELAY_SEC = 1.1;
const BOUNCER_ELITE_GAP_SHIFT = 220;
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
const DEALER_ACE_FAN_INTERVAL_SEC = 1.75;
const DEALER_ACE_FAN_VISIBLE_SPEED = 215;
const DEALER_ACE_FIND_PEEK_SEC = 0.5;
const DEALER_ACE_FIND_SWAP_SEC = 0.45;
const DEALER_ACE_FIND_SETTLE_SEC = 0.5;
const DEALER_ACE_FIND_GLINT_SEC = 0.3;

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
    const eliteWire =
      e.isElite || Boolean(e.isMiniboss) || nearestFree.isElite || Boolean(nearestFree.isMiniboss);
    const atk = getScaledEnemyAttack('regular_shot', act, eliteWire);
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
      openingSlackSec: PARTNER_OPENING_SLACK_SEC,
      warningSec: PARTNER_WARNING_SEC,
      liveSec: PARTNER_LIVE_SEC,
      maxLength: eliteWire ? PARTNER_ELITE_WIRE_MAX_LEN : PARTNER_WIRE_MAX_LEN,
      sweepSpeed: PARTNER_WIRE_SWEEP_SPEED,
      spinSpeed: eliteWire ? (e.orbitDir >= 0 ? PARTNER_ELITE_SPIN_RAD_PER_SEC : -PARTNER_ELITE_SPIN_RAD_PER_SEC) : 0,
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
    if (e.isElite || e.isMiniboss) {
      nearestSoloLink.maxLength = PARTNER_ELITE_WIRE_MAX_LEN;
      nearestSoloLink.spinSpeed =
        e.orbitDir >= 0 ? PARTNER_ELITE_SPIN_RAD_PER_SEC : -PARTNER_ELITE_SPIN_RAD_PER_SEC;
    }
    e.cardShotFired = false;
    return nearestSoloLink;
  }

  // 3. Alone (odd count, lone elite, or guest): toss an unshootable floating poker chip.
  const eliteWire = e.isElite || Boolean(e.isMiniboss);
  const p = world.player;
  const ab = world.arenaBounds;
  const toPlayerX = p.x - e.x;
  const toPlayerY = p.y - e.y;
  const dist = Math.hypot(toPlayerX, toPlayerY) || 1;
  let perpX = (-toPlayerY / dist) * (e.orbitDir >= 0 ? 1 : -1);
  let perpY = (toPlayerX / dist) * (e.orbitDir >= 0 ? 1 : -1);
  const span = eliteWire ? 290 : 230;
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

  const atk = getScaledEnemyAttack('regular_shot', act, eliteWire);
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
      openingSlackSec: PARTNER_OPENING_SLACK_SEC,
    warningSec: PARTNER_WARNING_SEC,
    liveSec: PARTNER_LIVE_SEC,
    maxLength: eliteWire ? PARTNER_ELITE_WIRE_MAX_LEN : PARTNER_WIRE_MAX_LEN,
    sweepSpeed: PARTNER_WIRE_SWEEP_SPEED,
    spinSpeed: eliteWire ? (e.orbitDir >= 0 ? PARTNER_ELITE_SPIN_RAD_PER_SEC : -PARTNER_ELITE_SPIN_RAD_PER_SEC) : 0,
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
 * Slack (1.0s for a new wire, then 2.2s, faint harmless wire + 1 aimed shot each) -> Warning (0.7s, taut >= 180px from player)
 * -> Live (1.6s, <= 280px long, sweeps at 160 px/s, 10 damage, hits at most once).
 * Elite: wire up to 340px, turning at 0.8 rad/s while live.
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

    let link = findPartnerWire(world, e.id);
    if (!link && e.stateTimer >= 0.4 && isInsideArena(world, e.x, e.y, 10)) {
      link = pairOrChipPartner(e, world, act);
    }

    if (!link) {
      e.fireCooldown = 0.85;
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
        const mx = (e.x + otherCat.x) * 0.5;
        const my = (e.y + otherCat.y) * 0.5;
        const fromPlayerX = mx - p.x;
        const fromPlayerY = my - p.y;
        const mDist = Math.hypot(fromPlayerX, fromPlayerY) || 1;
        const ux = fromPlayerX / mDist;
        const uy = fromPlayerY / mDist;
        const targetMidX = clampVal(p.x + ux * 198, ab.minX + 120, ab.maxX - 120);
        const targetMidY = clampVal(p.y + uy * 198, ab.minY + 95, ab.maxY - 95);
        const px = -uy;
        const py = ux;
        const curDot = (e.x - otherCat.x) * px + (e.y - otherCat.y) * py;
        const side = Math.abs(curDot) > 12 ? (curDot >= 0 ? 1 : -1) : isA ? 1 : -1;
        const halfSpan = Math.min(155, ((link.maxLength ?? PARTNER_WIRE_MAX_LEN) - 40) * 0.5);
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
        steerOrbitBand(e, world, dt, 194, 224, 138);
      }

      // Filler shots continue while in Slack (once per 2.2s beat, even if waiting for the big-attack lock).
      if (e.fireCooldown > PARTNER_SLACK_SEC) e.fireCooldown = 0.85;
      e.fireCooldown -= dt;
      if (canFire && e.fireCooldown <= 0 && isInsideArena(world, e.x, e.y, 16)) {
        e.fireCooldown = PARTNER_SLACK_SEC;
        e.cardShotFired = true;
        const atk = getScaledEnemyAttack('regular_shot', act, e.isElite || Boolean(e.isMiniboss));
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
      e.fireCooldown = 0.85;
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

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 108 : e.isElite ? 92 : 74;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const preCharge = computePreFireCharge(e, 0.35);

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(hit.jitterX, rec.kickY);
    const bob = 1 + Math.sin(totalTime * 6 + e.id) * 0.028;
    ctx.scale(spawnS * rec.scaleX * hit.scaleX * bob, (spawnS * rec.scaleY * hit.scaleY) / bob);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const frameIdx =
      (e.recoilTimer ?? 0) > 0
        ? 2
        : preCharge > 0.12 || Math.sin(totalTime * 6.5 + e.id) > 0.25
          ? 1
          : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      ox,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      frameIdx
    );

    // Spinning antique-brass nose propeller blur matching the biplane nose cone
    drawSpinningPropBlur(ctx, 0, oy + drawH * 0.87, drawW * 0.17, totalTime, e.id * 1.7, 52);

    if (preCharge > 0.08) {
      drawPreFireGlint(ctx, 0, oy + drawH * 0.88, preCharge, '#FDA4AF', e.isElite ? 10 : 8);
    }
    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.9, rec.flashFrac, '#FDA4AF', 11);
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

function pickCardWallGapCenter(
  world: EngineWorldState,
  gapHalfWidth: number,
  axis: 'horizontal' | 'vertical' = 'horizontal'
): number {
  const ab = world.arenaBounds;
  const p = world.player;
  const minGap = (axis === 'horizontal' ? ab.minX : ab.minY) + gapHalfWidth + 24;
  const maxGap = (axis === 'horizontal' ? ab.maxX : ab.maxY) - gapHalfWidth - 24;

  // Hold the Line: gap must pass through the active hold zone.
  if (world.holdZone && !world.holdZone.completed) {
    const hz = world.holdZone;
    const center = axis === 'horizontal' ? hz.x : hz.y;
    const jitter = (Math.random() - 0.5) * hz.radius * 0.7;
    return clampVal(center + jitter, minGap, maxGap);
  }

  // Airship Escort: gap must pass through the active escort aura.
  if (world.airshipEscort && !world.airshipEscort.destroyed && !world.airshipEscort.delivered) {
    const esc = world.airshipEscort;
    if (axis === 'horizontal') {
      const leadX = esc.x + Math.min(esc.auraRadius * 0.55, esc.speed * 0.9);
      return clampVal(leadX, minGap, maxGap);
    }
    return clampVal(esc.y, minGap, maxGap);
  }

  const pCoord = axis === 'horizontal' ? p.x : p.y;
  const lo = Math.max(minGap, pCoord - BOUNCER_WALL_MAX_SIDE_OFFSET);
  const hi = Math.min(maxGap, pCoord + BOUNCER_WALL_MAX_SIDE_OFFSET);
  const offset = 155 + Math.random() * 145; // [155, 300] <= 320
  const roomHigh = hi - pCoord;
  const roomLow = pCoord - lo;
  let dir: 1 | -1;
  if (roomHigh < 130 && roomLow >= 130) {
    dir = -1;
  } else if (roomLow < 130 && roomHigh >= 130) {
    dir = 1;
  } else {
    dir = Math.random() < 0.5 ? 1 : -1;
  }
  return clampVal(pCoord + dir * offset, lo, hi);
}

function pickEliteSecondGap(world: EngineWorldState, gap1: number, gapHalfWidth: number): number {
  const ab = world.arenaBounds;
  const minGap = ab.minX + gapHalfWidth + 24;
  const maxGap = ab.maxX - gapHalfWidth - 24;

  // In held-area events, shift while still passing through the held area.
  if (world.holdZone && !world.holdZone.completed) {
    const hz = world.holdZone;
    const hLo = Math.max(minGap, hz.x - hz.radius * 0.7);
    const hHi = Math.min(maxGap, hz.x + hz.radius * 0.7);
    const dir = gap1 <= hz.x ? 1 : -1;
    return clampVal(gap1 + dir * BOUNCER_ELITE_GAP_SHIFT, hLo, hHi);
  }
  if (world.airshipEscort && !world.airshipEscort.destroyed && !world.airshipEscort.delivered) {
    const esc = world.airshipEscort;
    const eLo = Math.max(minGap, esc.x - esc.auraRadius * 0.65);
    const eHi = Math.min(maxGap, esc.x + esc.auraRadius * 0.85);
    const dir = gap1 <= esc.x ? 1 : -1;
    return clampVal(gap1 + dir * BOUNCER_ELITE_GAP_SHIFT, eLo, eHi);
  }

  const canRight = gap1 + BOUNCER_ELITE_GAP_SHIFT <= maxGap;
  const canLeft = gap1 - BOUNCER_ELITE_GAP_SHIFT >= minGap;
  let dir: 1 | -1;
  if (canRight && !canLeft) dir = 1;
  else if (canLeft && !canRight) dir = -1;
  else dir = Math.random() < 0.5 ? 1 : -1;
  return clampVal(gap1 + dir * BOUNCER_ELITE_GAP_SHIFT, minGap, maxGap);
}

/** Spawns a Card Bouncer wall set (normal, Elite staggered pair, or Tiny McGraw Ace Phase 1/2). */
export function spawnCardBouncerWallSet(world: EngineWorldState, e: EnemyUnit): void {
  const p = world.player;
  const ab = world.arenaBounds;
  const act = world.activeEncounter?.act ?? 1;
  const atk = getScaledEnemyAttack('heavy_shot', act, e.isElite || Boolean(e.isMiniboss));
  const gap1 = pickCardWallGapCenter(world, BOUNCER_WALL_GAP_HALF, 'horizontal');

  if (e.isMiniboss) {
    if (e.phase >= 2) {
      // Tiny McGraw Phase 2: downward wall first; only once it has passed does the sideways wall cross.
      world.empSqualls.push({
        axis: 'horizontal',
        pos: ab.minY,
        speed: BOUNCER_WALL_SPEED,
        gapCenter: gap1,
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
      e.cardAceState = { ...e.cardAceState, followupSideWall: true };
    } else {
      // Tiny McGraw Phase 1 ("Cut the Deck"): top and bottom walls with lined-up gaps.
      world.empSqualls.push(
        {
          axis: 'horizontal',
          pos: ab.minY,
          speed: BOUNCER_WALL_SPEED,
          gapCenter: gap1,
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
        },
        {
          axis: 'horizontal',
          pos: ab.maxY,
          speed: -BOUNCER_WALL_SPEED,
          gapCenter: gap1,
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
        }
      );
    }
    e.recoilTimer = 0.22;
    soundEngine.playThermalCharge();
    return;
  }

  const distTop = p.y - ab.minY;
  const distBottom = ab.maxY - p.y;
  const fromTop = distTop >= distBottom;

  world.empSqualls.push({
    axis: 'horizontal',
    pos: fromTop ? ab.minY : ab.maxY,
    speed: fromTop ? BOUNCER_WALL_SPEED : -BOUNCER_WALL_SPEED,
    gapCenter: gap1,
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

  if (e.isElite) {
    // Elite: second wall 1.1s later, its gap 220px over.
    const gap2 = pickEliteSecondGap(world, gap1, BOUNCER_WALL_GAP_HALF);
    world.empSqualls.push({
      axis: 'horizontal',
      pos: fromTop ? ab.minY : ab.maxY,
      speed: fromTop ? BOUNCER_WALL_SPEED : -BOUNCER_WALL_SPEED,
      gapCenter: gap2,
      gapHalfWidth: BOUNCER_WALL_GAP_HALF,
      age: 0,
      delaySec: BOUNCER_ELITE_WALL_DELAY_SEC,
      telegraphSec: BOUNCER_WALL_WARNING_SEC + BOUNCER_ELITE_WALL_DELAY_SEC,
      halfThickness: BOUNCER_WALL_HALF_THICKNESS,
      damage: atk.damage,
      accuracy: atk.accuracy,
      triggeredPlayer: false,
      style: 'card_wall',
      ownerEnemyId: e.id,
      ownerKind: 'card_bouncer',
      sourceLabel: 'card_bouncer.wall',
    });
  }

  e.recoilTimer = 0.2;
  soundEngine.playThermalCharge();
}

/**
 * 2. Card Bouncer (`card_bouncer`) — Heavy, 160 hull in Act 1, armoured.
 * Sweeps a wall of playing cards across the whole sky from top or bottom with one 150px gap.
 * Elite: second wall 1.1s later, gap 220px over.
 * Ace ("Tiny" McGraw): Phase 1 Cut the Deck (top & bottom lined up); Phase 2 downward then sideways (320 px/s).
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
      e.dashTimer = BOUNCER_WALL_REST_SEC;
      return 'keep';
    }

    // Tiny McGraw Phase 2: launch the sideways wall ONLY once the downward wall has passed.
    if (e.isMiniboss && e.cardAceState?.followupSideWall) {
      if (canStartCardTableAttack(world)) {
        const fromLeft = p.x - ab.minX >= ab.maxX - p.x;
        const sideGap = pickCardWallGapCenter(world, BOUNCER_WALL_GAP_HALF, 'vertical');
        const atk = getScaledEnemyAttack('heavy_shot', act, true);
        world.empSqualls.push({
          axis: 'vertical',
          pos: fromLeft ? ab.minX : ab.maxX,
          speed: fromLeft ? BOUNCER_ACE_SIDE_WALL_SPEED : -BOUNCER_ACE_SIDE_WALL_SPEED,
          gapCenter: sideGap,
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
        e.cardAceState.followupSideWall = false;
        e.dashTimer = BOUNCER_WALL_REST_SEC;
        e.recoilTimer = 0.2;
        soundEngine.playThermalCharge();
        return 'keep';
      }
      return 'keep';
    }

    e.dashTimer = Math.max(0, (e.dashTimer ?? BOUNCER_WALL_REST_SEC) - dt);

    if (
      e.dashTimer <= 0 &&
      isInsideArena(world, e.x, e.y, 14) &&
      canStartCardTableAttack(world)
    ) {
      spawnCardBouncerWallSet(world, e);
      e.dashTimer = BOUNCER_WALL_REST_SEC;
      return 'keep';
    }

    // Rest filler: two slow aimed cards every 2.4s.
    if ((e.burstShotsLeft ?? 0) > 0) {
      e.burstTimer = (e.burstTimer ?? 0) - dt;
      if ((e.burstTimer ?? 0) <= 0) {
        const atk = getScaledEnemyAttack('regular_shot', act, e.isElite || Boolean(e.isMiniboss));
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
    const drawH = e.isMiniboss ? 136 : e.isElite ? 112 : 94;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const wallCharge =
      e.stateTimer > 0.6 && (e.dashTimer ?? 99) > 0 && (e.dashTimer ?? 99) < 0.45
        ? 1 - (e.dashTimer ?? 0) / 0.45
        : 0;
    const preCharge = Math.max(computePreFireCharge(e, 0.38), wallCharge);

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(hit.jitterX, rec.kickY);
    const breathe = 1 + Math.sin(totalTime * 3.8 + e.id) * 0.025 + preCharge * 0.035;
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * breathe,
      (spawnS * rec.scaleY * hit.scaleY) / breathe
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const frameIdx =
      (e.recoilTimer ?? 0) > 0
        ? 2
        : preCharge > 0.12 || Math.sin(totalTime * 4.2 + e.id) > 0.35
          ? 1
          : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      ox,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      frameIdx
    );

    // Twin bottom brass cannon glints & muzzle flashes matching card_bouncer_1798634242903.jpg
    const barrelX = drawW * 0.065;
    const barrelY = oy + drawH * 0.94;
    if (preCharge > 0.08) {
      drawPreFireGlint(ctx, -barrelX, barrelY, preCharge, '#FDE68A', e.isElite ? 9 : 7.5);
      drawPreFireGlint(ctx, barrelX, barrelY, preCharge, '#FDE68A', e.isElite ? 9 : 7.5);
    }
    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, -barrelX, barrelY, rec.flashFrac, '#FDE68A', 11);
      drawMuzzleFlash(ctx, barrelX, barrelY, rec.flashFrac, '#FDE68A', 11);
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

/** Spawns a Card Dealer monte hand (normal 3-lane, Elite 5-lane 2-live, or Queenie Vance Ace P1/P2). */
export function spawnCardDealerHand(world: EngineWorldState, e: EnemyUnit, forceNewAngle = false): void {
  const p = world.player;
  const act = world.activeEncounter?.act ?? 1;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  let angle = Math.hypot(dx, dy) > 1e-4 ? Math.atan2(dy, dx) : Math.PI * 0.5;
  if (forceNewAngle && e.cardAceState?.lastHandAngle !== undefined) {
    let diff = angle - e.cardAceState.lastHandAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < 0.55) {
      angle = e.cardAceState.lastHandAngle + 0.72;
    }
  }
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const atk = getScaledEnemyAttack('sniper_shot', act, e.isElite || Boolean(e.isMiniboss));
  const suitOffset = Math.floor(Math.random() * DEALER_SUITS.length);

  if (e.isMiniboss && e.phase >= 2) {
    // Queenie Vance Phase 2 ("Find the Lady"): peek 0.5s -> 2 swaps (0.45s each) -> 0.5s settle (0.3s glint) -> strike.
    const liveIdx = Math.floor(Math.random() * 3);
    const otherA = (liveIdx + 1) % 3;
    const otherB = (liveIdx + 2) % 3;
    const swap1: [number, number] = Math.random() < 0.5 ? [liveIdx, otherA] : [liveIdx, otherB];
    const swap2: [number, number] = Math.random() < 0.5 ? [liveIdx, otherB] : [otherA, otherB];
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
        isLive: idx === liveIdx,
        suit: idx === liveIdx ? '♥' : DEALER_SUITS[(suitOffset + idx) % DEALER_SUITS.length],
      })),
      liveCount: 1,
      findTheLady: {
        peekSec: DEALER_ACE_FIND_PEEK_SEC,
        swapSec: DEALER_ACE_FIND_SWAP_SEC,
        swaps: [swap1, swap2],
        settleSec: DEALER_ACE_FIND_SETTLE_SEC,
        glintSec: DEALER_ACE_FIND_GLINT_SEC,
        swapsApplied: 0,
      },
      age: 0,
      dealSec: DEALER_ACE_FIND_PEEK_SEC + DEALER_ACE_FIND_SWAP_SEC * 2,
      revealSec: DEALER_ACE_FIND_SETTLE_SEC,
      strikeSec: DEALER_STRIKE_SEC,
      damage: atk.damage,
      accuracy: atk.accuracy,
      revealed: false,
      hasHitPlayer: false,
      sourceLabel: 'card_dealer.lanes',
    });
    e.cardAceState = { ...e.cardAceState, lastHandAngle: angle, handChainLeft: 0 };
    e.recoilTimer = 0.2;
    soundEngine.playThermalCharge();
    return;
  }

  const isEliteFive = e.isElite && !e.isMiniboss;
  const offsets = isEliteFive
    ? [-DEALER_LANE_WIDTH * 2, -DEALER_LANE_WIDTH, 0, DEALER_LANE_WIDTH, DEALER_LANE_WIDTH * 2]
    : [-DEALER_LANE_WIDTH, 0, DEALER_LANE_WIDTH];

  world.cardDealerLanes.push({
    ownerEnemyId: e.id,
    ownerKind: 'card_dealer',
    originX: p.x,
    originY: p.y,
    dirX,
    dirY,
    laneWidth: DEALER_LANE_WIDTH,
    lanes: offsets.map((offset, idx) => ({
      offset,
      isLive: false,
      suit: DEALER_SUITS[(suitOffset + idx) % DEALER_SUITS.length],
    })),
    liveCount: isEliteFive ? 2 : 1,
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
  if (e.isMiniboss) {
    e.cardAceState = { ...e.cardAceState, lastHandAngle: angle };
  }
  e.recoilTimer = 0.18;
  soundEngine.playRailSnap();
}

/**
 * 3. Card Dealer (`card_dealer`) — Sniper, 110 hull in Act 1.
 * Holds 300-400px away and plays three-card monte.
 * Elite: five lanes, two live, never next to each other.
 * Ace (Queenie Vance): 3-card fans between hands; Phase 1 deals three hands in a row at new angles;
 * Phase 2 plays Find the Lady (0.5s peek, two 0.45s swaps, 0.5s settle with 0.3s glint, then strike).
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
  getInitialFireCooldown: () => 1.8,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) => ({
    ...initStandardEdgeSpawn(world, edge, forcedPos, 310 + Math.random() * 60, anchorBearing),
    extra: {
      dashTimer: 1.3 + Math.random() * 0.6,
    },
  }),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const { world } = ctx;
    const act = world.activeEncounter?.act ?? 1;

    e.angle = angleToPlayer;
    steerOrbitBand(e, world, dt, 300, 400, 128);

    const hasOwnLanes = world.cardDealerLanes.some((h) => h.ownerEnemyId === e.id);
    if (hasOwnLanes) {
      // Wait for current hand to finish before ticking next hand or rest.
      if (!e.isMiniboss || (e.cardAceState?.handChainLeft ?? 0) <= 0) {
        e.dashTimer = DEALER_REST_SEC;
      } else {
        e.dashTimer = 0.05;
      }
      return 'keep';
    }

    // Queenie Vance (Ace): fires three-card fans between hands so Rival Ace Duel stays active.
    if (e.isMiniboss && canFire) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0 && isInsideArena(world, e.x, e.y, 18)) {
        const atk = getScaledEnemyAttack('regular_shot', act, true);
        for (const spread of [-0.26, 0, 0.26]) {
          const a = angleToPlayer + spread;
          spawnEnemyBullet(
            world,
            e.x + Math.cos(a) * 20,
            e.y + Math.sin(a) * 20,
            a,
            DEALER_ACE_FAN_VISIBLE_SPEED / ENEMY_BULLET_SPEED_MULT,
            ENEMY_BULLET_RADII.boss_diamond,
            'boss_diamond',
            atk,
            5.5,
            undefined,
            undefined,
            false,
            e.kind
          );
        }
        e.fireCooldown = DEALER_ACE_FAN_INTERVAL_SEC;
        e.recoilTimer = 0.16;
        soundEngine.playRailSnap();
      }
    } else {
      e.fireCooldown = 99;
    }

    e.dashTimer = Math.max(0, (e.dashTimer ?? DEALER_REST_SEC) - dt);
    if (
      e.dashTimer <= 0 &&
      isInsideArena(world, e.x, e.y, 14) &&
      canStartCardTableAttack(world)
    ) {
      if (e.isMiniboss && e.phase === 1) {
        const chainLeft = e.cardAceState?.handChainLeft ?? 0;
        if (chainLeft > 0) {
          spawnCardDealerHand(world, e, true);
          e.cardAceState = { ...e.cardAceState, handChainLeft: chainLeft - 1 };
          e.dashTimer = chainLeft - 1 > 0 ? 0.05 : DEALER_REST_SEC;
        } else {
          // Start a 3-hand Phase 1 set (this hand + 2 follow-ups at new angles).
          spawnCardDealerHand(world, e, false);
          e.cardAceState = { ...e.cardAceState, handChainLeft: 2 };
          e.dashTimer = 0.05;
        }
      } else {
        spawnCardDealerHand(world, e, false);
        e.dashTimer = DEALER_REST_SEC;
      }
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 116 : e.isElite ? 98 : 82;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.8);
    const hit = computeHitJolt(e);
    const dealCharge =
      e.stateTimer > 0.6 && (e.dashTimer ?? 99) > 0 && (e.dashTimer ?? 99) < 0.45
        ? 1 - (e.dashTimer ?? 0) / 0.45
        : 0;
    const preCharge = Math.max(computePreFireCharge(e, 0.35), dealCharge);
    const crouch = preCharge * 0.65;

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(hit.jitterX, rec.kickY - crouch * 3.5);
    const sway = preCharge > 0.15 ? 0 : Math.sin(totalTime * 4.5 + e.id) * 0.04;
    ctx.rotate(sway);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + crouch * 0.08),
      spawnS * rec.scaleY * hit.scaleY * (1 - crouch * 0.09)
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const frameIdx = (e.recoilTimer ?? 0) > 0 ? 2 : preCharge > 0.12 ? 1 : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      ox,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      frameIdx
    );

    // Long brass sniper barrel tip glint & flash matching card_dealer_1798634245342.jpg
    const tipY = oy + drawH * 0.95;
    if (preCharge > 0.08) {
      drawPreFireGlint(ctx, 0, tipY, preCharge, '#FDE047', e.isElite ? 10 : 8);
    }
    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, tipY, rec.flashFrac, '#FDE047', 12);
    }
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
