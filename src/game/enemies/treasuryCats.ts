import { soundEngine } from '../audio';
import {
  canFitKinematicVolley,
  dropRecallCoinsForOwner,
  ENEMY_BULLET_RADII,
  ENEMY_BULLET_SPEED_MULT,
  hasHangingRecallCoins,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnParticle,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import { clampArenaX, clampArenaY, isInsideArena, pickStandoffPoint } from '../engine/spawnDirector';
import {
  computeHitJolt,
  computePreFireCharge,
  computeRecoilKinematics,
  computeSpawnScale,
  drawMuzzleFlash,
  drawPreFireGlint,
} from '../unitAnimations';
import { ENEMY_DROP_RATES, getScaledEnemyAttack } from './scaling';
import {
  drawUnitSpriteWithFlash,
  handleMinibossDeathIfApplicable,
  initStandardEdgeSpawn,
} from './shared';
import type { EnemyArchetypeHandler } from './types';

// ==================== THE VAULT KING'S PACK (THE TREASURY) ====================

/** Visible speeds; divided by ENEMY_BULLET_SPEED_MULT (1.15) at each spawnEnemyBullet call site. */
const MUNCHKIN_THROW_VISIBLE_SPEED = 265;
const MUNCHKIN_RECALL_SPEED_MULT = 320 / 265;
const MUNCHKIN_WINDUP_SEC = 0.45;
const MUNCHKIN_BRAKE_SEC = 0.25;
const MUNCHKIN_REGULAR_OFFSETS = [-0.35, 0, 0.35] as const;
const MUNCHKIN_ELITE_OFFSETS = [-0.6, -0.3, 0, 0.3, 0.6] as const;

const PERSIAN_BAR_VISIBLE_SPEED = 150;
const PERSIAN_COIN_VISIBLE_SPEED = 90;
const PERSIAN_ELITE_FAST_COIN_VISIBLE_SPEED = 140;
const PERSIAN_WINDUP_SEC = 0.6;
const PERSIAN_COOLDOWN_SEC = 4.5;

const KORAT_COIN_VISIBLE_SPEED = 230;
const KORAT_WINDUP_SEC = 0.6;
const KORAT_OFFSETS = [-0.42, 0, 0.42] as const;
const KORAT_SWELL_START_REGULAR = 220;
const KORAT_SWELL_START_ELITE = 190;
const KORAT_SWELL_RATE = 0.4;
const KORAT_SWELL_MAX_RADIUS = 75;
const KORAT_ACE_SECOND_DELAY = 0.9;
const KORAT_ACE_TURN_RAD = 0.21;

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
  // Perpendicular strafe direction
  const tx = -uy * e.orbitDir;
  const ty = ux * e.orbitDir;

  // Radial pull to stay within [minDist, maxDist]
  const mid = (minDist + maxDist) * 0.5;
  let radial = 0;
  if (dist < minDist) {
    radial = Math.min(1, (minDist - dist) / 70);
  } else if (dist > maxDist) {
    radial = -Math.min(1, (dist - maxDist) / 70);
  } else {
    radial = ((mid - dist) / Math.max(1, maxDist - minDist)) * 0.25;
  }

  // Softly push away from arena walls so strafing stays inside the sky
  const ab = world.arenaBounds;
  let wallX = 0;
  let wallY = 0;
  if (e.x < ab.minX + 76) wallX += (ab.minX + 76 - e.x) / 76;
  if (e.x > ab.maxX - 76) wallX -= (e.x - (ab.maxX - 76)) / 76;
  if (e.y < ab.minY + 70) wallY += (ab.minY + 70 - e.y) / 70;
  if (e.y > ab.maxY - 70) wallY -= (e.y - (ab.maxY - 70)) / 70;

  // Flip strafe direction occasionally if cornered
  if (Math.hypot(wallX, wallY) > 0.75 && tx * wallX + ty * wallY < -0.3) {
    e.orbitDir *= -1;
  }

  let vx = tx * 0.85 + ux * radial + wallX * 1.1;
  let vy = ty * 0.85 + uy * radial + wallY * 1.1;
  const len = Math.hypot(vx, vy) || 1;
  vx = (vx / len) * maxSpeed;
  vy = (vy / len) * maxSpeed;

  e.vx += (vx - e.vx) * Math.min(1, 5.2 * dt);
  e.vy += (vy - e.vy) * Math.min(1, 5.2 * dt);
  e.x = clampArenaX(world, e.stateTimer, e.x + e.vx * dt, 0.65, 44, e.x);
  e.y = clampArenaY(world, e.stateTimer, e.y + e.vy * dt, 0.65, 44, 44, e.y);
}

/**
 * 1. Copper Munchkin (`vault_munchkin`) — Light.
 * Throws copper-gold coins past the player, hangs them with pale threads while slowing down,
 * then recalls them straight back to itself.
 */
export const vaultMunchkinHandler: EnemyArchetypeHandler = {
  kind: 'vault_munchkin',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1550 : isElite ? 450 : 175),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.vault_munchkin,
  getInitialFireCooldown: () => 1.0 + Math.random() * 0.65,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 150 + Math.random() * 90, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const world = ctx.world;
    const hanging = hasHangingRecallCoins(world, e.id);
    const maxSpeed = hanging ? 195 * 0.35 : 195;

    if (e.stateTimer < 0.7) {
      const dxT = e.targetX - e.x;
      const dyT = e.targetY - e.y;
      e.vx = Math.max(-maxSpeed, Math.min(maxSpeed, dxT * 2.4));
      e.vy = Math.max(-maxSpeed, Math.min(maxSpeed, dyT * 2.4));
      e.x = clampArenaX(world, e.stateTimer, e.x + e.vx * dt, 0.65, 44, e.x);
      e.y = clampArenaY(world, e.stateTimer, e.y + e.vy * dt, 0.65, 44, 44, e.y);
    } else {
      steerOrbitBand(e, world, dt, 230, 330, maxSpeed);
    }

    e.angle = e.telegraphTimer > 0 ? e.telegraphAngle : angleToPlayer;

    if (canFire && isInsideArena(world, e.x, e.y, 26)) {
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        // Aim follows player for first 0.25s, then locks for final 0.20s.
        if (e.telegraphTimer > 0.2) {
          e.telegraphAngle = angleToPlayer;
        }
        if (e.telegraphTimer <= 0) {
          const offsets = e.isElite ? MUNCHKIN_ELITE_OFFSETS : MUNCHKIN_REGULAR_OFFSETS;
          const useRecall = canFitKinematicVolley(world, 'recall', offsets.length);
          const atk = getScaledEnemyAttack('regular_shot', e.level, e.isElite || Boolean(e.isMiniboss));
          const distToPlayer = Math.hypot(world.player.x - e.x, world.player.y - e.y);
          const stopDist = Math.max(220, Math.min(420, distToPlayer + 70));
          // Constant speed until last 0.25s linear brake -> distance = 265 * (T - 0.5 * 0.25).
          const triggerAt = stopDist / 265 + MUNCHKIN_BRAKE_SEC * 0.5;
          const muzzleX = e.x + Math.cos(e.telegraphAngle) * 16;
          const muzzleY = e.y + Math.sin(e.telegraphAngle) * 16;

          for (let idx = 0; idx < offsets.length; idx += 1) {
            const a = e.telegraphAngle + offsets[idx];
            // Elite: middle (idx 2) and outer (idx 0, 4) return after 0.7s; inner pair (idx 1, 3) after 1.15s.
            const hangSec = e.isElite && (idx === 1 || idx === 3) ? 1.15 : 0.7;
            spawnEnemyBullet(
              world,
              muzzleX,
              muzzleY,
              a,
              MUNCHKIN_THROW_VISIBLE_SPEED / ENEMY_BULLET_SPEED_MULT,
              ENEMY_BULLET_RADII.gold_coin,
              'gold_coin',
              atk,
              6.5,
              undefined,
              undefined,
              false,
              'vault_munchkin',
              undefined,
              useRecall
                ? {
                    kind: 'recall',
                    triggerAt,
                    auxDuration: hangSec,
                    speedMult: MUNCHKIN_RECALL_SPEED_MULT,
                    brakeDuration: MUNCHKIN_BRAKE_SEC,
                    ownerId: e.id,
                  }
                : undefined
            );
          }
          e.recoilTimer = 0.16;
          e.fireCooldown = Math.max(2.6, 3.2 - world.wave * 0.08);
          spawnExplosionParticles(world, muzzleX, muzzleY, '#F5B041', 5);
          soundEngine.playThermalCharge();
        }
      } else {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0) {
          e.telegraphTimer = MUNCHKIN_WINDUP_SEC;
          e.telegraphAngle = angleToPlayer;
        }
      }
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    dropRecallCoinsForOwner(ctx.world, e.id);
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e) {
    if (e.telegraphTimer <= 0) return;
    const progress = 1 - Math.min(1, e.telegraphTimer / MUNCHKIN_WINDUP_SEC);
    const offsets = e.isElite ? MUNCHKIN_ELITE_OFFSETS : MUNCHKIN_REGULAR_OFFSETS;
    const len = 85 + progress * 90;
    ctx.save();
    ctx.strokeStyle = `rgba(254, 240, 138, ${(0.28 + progress * 0.52).toFixed(2)})`;
    ctx.lineWidth = 1.6 + progress * 1.1;
    ctx.setLineDash([6, 6]);
    for (const off of offsets) {
      const a = e.telegraphAngle + off;
      ctx.beginPath();
      ctx.moveTo(e.x + Math.cos(a) * (e.radius + 4), e.y + Math.sin(a) * (e.radius + 4));
      ctx.lineTo(e.x + Math.cos(a) * len, e.y + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const drawW = e.isMiniboss ? 116 : e.isElite ? 92 : 76;
    const drawH = drawW * (sprite.height / sprite.width);
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.0);
    const hit = computeHitJolt(e);
    const preCharge = computePreFireCharge(e, MUNCHKIN_WINDUP_SEC);
    const bob = Math.sin(totalTime * 6.5 + e.id) * 2.2;

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(hit.jitterX, bob + rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const frameIdx = (e.recoilTimer ?? 0) > 0 ? 2 : e.telegraphTimer > 0 ? 1 : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      -drawH * sprite.pivotY,
      drawW,
      drawH,
      e.hitFlash,
      false,
      frameIdx
    );
    if (preCharge > 0.08) {
      drawPreFireGlint(ctx, 0, drawH * 0.36, preCharge, '#FDE047', e.isElite ? 10 : 8);
    }
    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, drawH * 0.38, rec.flashFrac, '#F5B041', 10);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isElite ? 1.2 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#B45309';
    ctx.strokeStyle = '#1C1208';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 7, 5, 0, Math.PI * 2);
    ctx.fill();
  },
};

/**
 * 2. Strongbox Persian (`vault_persian`) — Heavy (Armoured).
 * Fires a slow `bullion_bar` that sheds sideways `gold_coin` rungs every 110px.
 */
export const vaultPersianHandler: EnemyArchetypeHandler = {
  kind: 'vault_persian',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 41 : isElite ? 32 : 27),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1650 : isElite ? 560 : 290),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.vault_persian,
  getInitialFireCooldown: () => 1.35 + Math.random() * 0.75,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 110 + Math.random() * 80, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const world = ctx.world;
    const maxSpeed = 90;

    if (e.stateTimer < 0.9) {
      const dxT = e.targetX - e.x;
      const dyT = e.targetY - e.y;
      e.vx = Math.max(-maxSpeed, Math.min(maxSpeed, dxT * 1.8));
      e.vy = Math.max(-maxSpeed, Math.min(maxSpeed, dyT * 1.8));
      e.x = clampArenaX(world, e.stateTimer, e.x + e.vx * dt, 0.7, 54, e.x);
      e.y = clampArenaY(world, e.stateTimer, e.y + e.vy * dt, 0.7, 54, 54, e.y);
    } else {
      steerOrbitBand(e, world, dt, 300, 390, e.telegraphTimer > 0 ? maxSpeed * 0.45 : maxSpeed);
    }

    e.angle = e.telegraphTimer > 0 ? e.telegraphAngle : angleToPlayer;

    if (canFire && isInsideArena(world, e.x, e.y, 28)) {
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        // Track for first half of wind-up, then lock the bar's path line cleanly.
        if (e.telegraphTimer > PERSIAN_WINDUP_SEC * 0.5) {
          e.telegraphAngle = angleToPlayer;
        }
        if (e.telegraphTimer <= 0) {
          const useLadder = canFitKinematicVolley(world, 'ladder', 1);
          const atk = getScaledEnemyAttack('heavy_shot', e.level, e.isElite || Boolean(e.isMiniboss));
          const muzzleX = e.x + Math.cos(e.telegraphAngle) * (e.radius * 0.75);
          const muzzleY = e.y + Math.sin(e.telegraphAngle) * (e.radius * 0.75);

          spawnEnemyBullet(
            world,
            muzzleX,
            muzzleY,
            e.telegraphAngle,
            PERSIAN_BAR_VISIBLE_SPEED / ENEMY_BULLET_SPEED_MULT,
            ENEMY_BULLET_RADII.bullion_bar,
            'bullion_bar',
            atk,
            9.0,
            undefined,
            undefined,
            false,
            'vault_persian',
            undefined,
            useLadder
              ? {
                  kind: 'ladder',
                  triggerAt: 110,
                  ladderDrops: 6,
                  ladderOffsetPx: 0,
                  ladderMode: e.isElite ? 1 : 0,
                  ladderSide: e.orbitDir >= 0 ? 1 : -1,
                  childSpeed: PERSIAN_COIN_VISIBLE_SPEED / ENEMY_BULLET_SPEED_MULT,
                  childAltSpeed: PERSIAN_ELITE_FAST_COIN_VISIBLE_SPEED / ENEMY_BULLET_SPEED_MULT,
                  childLifetime: 3.5,
                }
              : undefined
          );
          e.recoilTimer = 0.2;
          e.fireCooldown = PERSIAN_COOLDOWN_SEC;
          spawnExplosionParticles(world, muzzleX, muzzleY, '#D4AF5F', 7);
          soundEngine.playLavaBurst();
        }
      } else {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0) {
          e.telegraphTimer = PERSIAN_WINDUP_SEC;
          e.telegraphAngle = angleToPlayer;
          soundEngine.playThermalCharge();
        }
      }
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e) {
    const drawLadderLine = (aim: number, progress: number, halfStepOffset: number) => {
      const cos = Math.cos(aim);
      const sin = Math.sin(aim);
      const nx = -sin;
      const ny = cos;
      const len = 520;
      ctx.save();
      ctx.strokeStyle = `rgba(212, 175, 95, ${(0.25 + progress * 0.55).toFixed(2)})`;
      ctx.lineWidth = 2.4 + progress * 1.4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(e.x + cos * (e.radius + 4), e.y + sin * (e.radius + 4));
      ctx.lineTo(e.x + cos * len, e.y + sin * len);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rung ticks marking where coins will drop along the bar's path
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.3 + progress * 0.55).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      for (let d = 110 - halfStepOffset; d <= len; d += 110) {
        const rx = e.x + cos * d;
        const ry = e.y + sin * d;
        ctx.beginPath();
        ctx.moveTo(rx - nx * 10, ry - ny * 10);
        ctx.lineTo(rx + nx * 10, ry + ny * 10);
        ctx.stroke();
      }
      ctx.restore();
    };

    if (e.telegraphTimer > 0) {
      const progress = 1 - Math.min(1, e.telegraphTimer / PERSIAN_WINDUP_SEC);
      drawLadderLine(e.telegraphAngle, progress, 0);
    } else if (e.isMiniboss && (e.aceSpecialTelegraph ?? 0) > 0) {
      const progress = 1 - Math.min(1, (e.aceSpecialTelegraph ?? 0) / 0.78);
      const spread = e.phase >= 2 ? 0.3 : 0.45;
      const aim = e.aceSpecialAngle ?? e.angle;
      drawLadderLine(aim - spread, progress, 0);
      drawLadderLine(aim + spread, progress, 55);
    }
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const drawW = e.isMiniboss ? 148 : e.isElite ? 114 : 96;
    const drawH = drawW * (sprite.height / sprite.width);
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.0);
    const hit = computeHitJolt(e);
    const preCharge = computePreFireCharge(e, PERSIAN_WINDUP_SEC);
    const sway = Math.sin(totalTime * 3.1 + e.id) * 0.04;

    ctx.rotate(e.angle - Math.PI / 2 + sway);
    ctx.translate(hit.jitterX, rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const frameIdx =
      (e.recoilTimer ?? 0) > 0
        ? 2
        : e.telegraphTimer > 0 || (e.aceSpecialTelegraph ?? 0) > 0
          ? 1
          : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      -drawH * sprite.pivotY,
      drawW,
      drawH,
      e.hitFlash,
      false,
      frameIdx
    );
    if (preCharge > 0.08) {
      drawPreFireGlint(ctx, 0, drawH * 0.4, preCharge, '#D4AF5F', e.isMiniboss ? 13 : 9.5);
    }
    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, drawH * 0.42, rec.flashFrac, '#FBBF24', e.isMiniboss ? 15 : 11);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
    ctx.strokeStyle = '#D4AF5F';
    ctx.lineWidth = 3;
    ctx.fillRect(-18, -15, 36, 30);
    ctx.strokeRect(-18, -15, 36, 30);
  },
};

function fireKoratVolley(
  e: EnemyUnit,
  world: EngineWorldState,
  baseAngle: number
): void {
  const useSwell = canFitKinematicVolley(world, 'swell', KORAT_OFFSETS.length);
  const atk = getScaledEnemyAttack('sniper_shot', e.level, e.isElite || Boolean(e.isMiniboss));
  const swellStart = e.isElite ? KORAT_SWELL_START_ELITE : KORAT_SWELL_START_REGULAR;
  const muzzleX = e.x + Math.cos(baseAngle) * 18;
  const muzzleY = e.y + Math.sin(baseAngle) * 18;

  for (const off of KORAT_OFFSETS) {
    const a = baseAngle + off;
    spawnEnemyBullet(
      world,
      muzzleX,
      muzzleY,
      a,
      KORAT_COIN_VISIBLE_SPEED / ENEMY_BULLET_SPEED_MULT,
      8,
      'gold_coin',
      atk,
      6.5,
      undefined,
      undefined,
      false,
      'vault_korat',
      undefined,
      useSwell
        ? {
            kind: 'swell',
            triggerAt: swellStart,
            swellRate: KORAT_SWELL_RATE,
            maxRadius: KORAT_SWELL_MAX_RADIUS,
          }
        : undefined
    );
  }
  e.recoilTimer = 0.18;
  spawnExplosionParticles(world, muzzleX, muzzleY, '#FDE047', 6);
  spawnParticle(world, muzzleX, muzzleY, 0, 0, 6, 0.2, '#FFFBEB', 0.9, 'spark');
  soundEngine.playRailSnap();
}

/**
 * 3. Compound Korat (`vault_korat`) — Sniper.
 * Holds a spot 310–400px away, does NOT flee if the player closes in, and fires 3 coins that
 * stay radius 8 until 220px (190px Elite) then swell to radius 75.
 */
export const vaultKoratHandler: EnemyArchetypeHandler = {
  kind: 'vault_korat',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 21),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1550 : isElite ? 500 : 240),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.vault_korat,
  getInitialFireCooldown: () => 1.25 + Math.random() * 0.7,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) => {
    const base = initStandardEdgeSpawn(world, edge, forcedPos, 85 + Math.random() * 70, anchorBearing);
    const spot = pickStandoffPoint(world, base.x, base.y, 310, 400, Math.random, anchorBearing);
    return {
      ...base,
      targetX: spot.x,
      targetY: spot.y,
    };
  },

  update(e, ctx, dt, angleToPlayer, canFire) {
    const world = ctx.world;

    // Glide to chosen spot and hold it; never runs away if Barnaby closes in.
    const dxT = e.targetX - e.x;
    const dyT = e.targetY - e.y;
    const distT = Math.hypot(dxT, dyT);
    if (distT > 6) {
      const moveSpd = Math.min(180, distT * 2.4);
      e.vx += ((dxT / distT) * moveSpd - e.vx) * Math.min(1, 5.0 * dt);
      e.vy += ((dyT / distT) * moveSpd - e.vy) * Math.min(1, 5.0 * dt);
    } else {
      e.vx *= Math.max(0, 1 - 8 * dt);
      e.vy *= Math.max(0, 1 - 8 * dt);
    }
    e.x = clampArenaX(world, e.stateTimer, e.x + e.vx * dt, 0.7, 46, e.x);
    e.y = clampArenaY(world, e.stateTimer, e.y + e.vy * dt, 0.7, 46, 46, e.y);
    e.angle =
      e.telegraphTimer > 0 || (e.burstShotsLeft ?? 0) > 0 ? e.telegraphAngle : angleToPlayer;

    if (canFire && isInsideArena(world, e.x, e.y, 26)) {
      // Ace (Rival Ace Duel): second volley 0.9s after the first, turned by +0.21 rad.
      if ((e.burstShotsLeft ?? 0) > 0) {
        e.burstTimer = (e.burstTimer ?? 0) - dt;
        if (e.burstTimer <= 0) {
          e.burstShotsLeft = 0;
          fireKoratVolley(e, world, e.telegraphAngle + KORAT_ACE_TURN_RAD);
          const spot = pickStandoffPoint(world, e.x, e.y, 310, 400);
          e.targetX = spot.x;
          e.targetY = spot.y;
        }
      } else if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        // Track until last 0.2s, then lock aim.
        if (e.telegraphTimer > 0.2) {
          e.telegraphAngle = angleToPlayer;
        }
        if (e.telegraphTimer <= 0) {
          fireKoratVolley(e, world, e.telegraphAngle);
          e.fireCooldown = Math.max(2.9, 3.6 - world.wave * 0.08);
          if (e.isMiniboss) {
            e.burstShotsLeft = 1;
            e.burstTimer = KORAT_ACE_SECOND_DELAY;
          } else {
            const spot = pickStandoffPoint(world, e.x, e.y, 310, 400);
            e.targetX = spot.x;
            e.targetY = spot.y;
          }
        }
      } else {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0) {
          e.telegraphTimer = KORAT_WINDUP_SEC;
          e.telegraphAngle = angleToPlayer;
          soundEngine.playThermalCharge();
        }
      }
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e) {
    let aim = e.telegraphAngle;
    let progress = 0;
    if (e.telegraphTimer > 0) {
      progress = 1 - Math.min(1, e.telegraphTimer / KORAT_WINDUP_SEC);
    } else if ((e.burstShotsLeft ?? 0) > 0 && (e.burstTimer ?? 1) <= 0.35) {
      aim = e.telegraphAngle + KORAT_ACE_TURN_RAD;
      progress = 1 - Math.min(1, (e.burstTimer ?? 0) / 0.35);
    } else {
      return;
    }

    const swellStart = e.isElite ? KORAT_SWELL_START_ELITE : KORAT_SWELL_START_REGULAR;
    const swellEnd = swellStart + (KORAT_SWELL_MAX_RADIUS - 8) / KORAT_SWELL_RATE;
    ctx.save();
    for (const off of KORAT_OFFSETS) {
      const a = aim + off;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const nx = -sin;
      const ny = cos;

      // Thin sightline up to where growth starts
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.28 + progress * 0.56).toFixed(2)})`;
      ctx.lineWidth = 1.6 + progress * 0.8;
      ctx.beginPath();
      ctx.moveTo(e.x + cos * (e.radius + 4), e.y + sin * (e.radius + 4));
      ctx.lineTo(e.x + cos * swellStart, e.y + sin * swellStart);
      ctx.stroke();

      // Widening trumpet showing where the coin swells from 8px to 75px
      const sx = e.x + cos * swellStart;
      const sy = e.y + sin * swellStart;
      const ex = e.x + cos * swellEnd;
      const ey = e.y + sin * swellEnd;
      const r0 = 8;
      const r1 = KORAT_SWELL_MAX_RADIUS;

      ctx.fillStyle = `rgba(251, 191, 36, ${(0.05 + progress * 0.08).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(sx + nx * r0, sy + ny * r0);
      ctx.lineTo(ex + nx * r1, ey + ny * r1);
      ctx.lineTo(ex - nx * r1, ey - ny * r1);
      ctx.lineTo(sx - nx * r0, sy - ny * r0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.22 + progress * 0.44).toFixed(2)})`;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(sx + nx * r0, sy + ny * r0);
      ctx.lineTo(ex + nx * r1, ey + ny * r1);
      ctx.moveTo(sx - nx * r0, sy - ny * r0);
      ctx.lineTo(ex - nx * r1, ey - ny * r1);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const drawW = e.isMiniboss ? 118 : e.isElite ? 92 : 78;
    const drawH = drawW * (sprite.height / sprite.width);
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const preCharge = computePreFireCharge(e, KORAT_WINDUP_SEC);
    const hover = Math.sin(totalTime * 4.4 + e.id) * 2.0;

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(hit.jitterX, hover + rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const frameIdx = (e.recoilTimer ?? 0) > 0 ? 2 : e.telegraphTimer > 0 ? 1 : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      -drawH * sprite.pivotY,
      drawW,
      drawH,
      e.hitFlash,
      false,
      frameIdx
    );
    if (preCharge > 0.08) {
      drawPreFireGlint(ctx, 0, drawH * 0.38, preCharge, '#FEF08A', e.isElite ? 10 : 8);
    }
    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, drawH * 0.4, rec.flashFrac, '#FDE047', 11);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.35 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#64748B';
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(13, -12);
    ctx.lineTo(0, -6);
    ctx.lineTo(-13, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
};
