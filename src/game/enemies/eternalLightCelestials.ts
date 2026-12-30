import { canStartProcession, startProcession } from '../engine/processionHazard';
import { spawnImplodingHalo } from './implodingHalo';
import { soundEngine } from '../audio';
import {
  ENEMY_BULLET_RADII,
  spawnEnemyBullet,
  spawnExplosionParticles,
  WORLD_H,
  WORLD_W,
} from '../engineState';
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

function getLightCadenceMult(_crown: number | undefined, _isEternalLight: boolean): number {
  return 1.0;
}

/**
 * 1. Choir-Hawk Ragdoll (`light_seraph_ragdoll`) — Delayed Prism Tripwire Skirmisher.
 *
 * Uniqueness contract:
 * - Glides on wide high-altitude cathedral arcs.
 * - Alternates between casting Delayed Prism Tripwire Lattices (`world.prismTripwires`,
 *   anchored across Barnaby's horizontal flight lane with a crisp 0.74s brass sightline)
 *   and firing twin angled `prism_lance` darts.
 * - Zero splitting, zero webs, zero hooks, zero beams.
 */
export const lightSeraphRagdollHandler: EnemyArchetypeHandler = {
  kind: 'light_seraph_ragdoll',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 32 : isElite ? 26 : 22),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1650 : isElite ? 520 : 250),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.light_seraph_ragdoll,
  getInitialFireCooldown: () => 0.95 + Math.random() * 0.65,

  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 112 + Math.random() * 135, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const world = ctx.world;
    const cadence = getLightCadenceMult(world.lightCrown, world.isEternalLightRun);
    const sweepFreq = 0.85 * cadence;
    const desiredX = Math.max(
      world.arenaBounds.minX + 110,
      Math.min(world.arenaBounds.maxX - 110, e.targetX + Math.sin(e.stateTimer * sweepFreq + e.id) * 195)
    );
    const desiredY = Math.max(
      world.arenaBounds.minY + 84,
      Math.min(world.arenaBounds.maxY - 84, e.targetY + Math.cos(e.stateTimer * 1.15 + e.id) * 34)
    );

    e.vx = (desiredX - e.x) * 2.6;
    e.vy = (desiredY - e.y) * 2.6;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.angle = angleToPlayer;

    if (!canFire) return 'keep';

    e.fireCooldown -= dt;
    if (e.fireCooldown > 0) return 'keep';

    const step = (e.bossStepIndex ?? 0) % 2;
    e.bossStepIndex = step + 1;

    if (step === 0) {
      // Cast a Delayed Prism Tripwire Lattice spanning across Barnaby's horizontal strafe corridor!
      const wireAtk = getScaledEnemyAttack('light_prism_wire', e.level, e.isElite || e.isMiniboss);
      const px = Math.max(76, Math.min(WORLD_W - 76, world.player.x + world.player.vx * 0.56));
      const py = world.player.y;
      const tilt = ((e.id + (e.bossStepIndex ?? 0)) % 2 === 0 ? 1 : -1) * 0.42;
      const halfSpan = e.isMiniboss ? 235 : 192;
      // Vertical-leaning diagonal tripwire directly cuts horizontal strafers unless they weave through
      const dx = Math.sin(tilt) * halfSpan;
      const dy = Math.cos(tilt) * halfSpan;
      const x1 = Math.max(46, Math.min(WORLD_W - 46, px - dx));
      const y1 = Math.max(76, Math.min(WORLD_H - 46, py - dy));
      const x2 = Math.max(46, Math.min(WORLD_W - 46, px + dx));
      const y2 = Math.max(76, Math.min(WORLD_H - 46, py + dy));

      world.prismTripwires.push({
        ownerEnemyId: e.id,
        ownerKind: 'light_seraph_ragdoll',
        x1,
        y1,
        x2,
        y2,
        age: 0,
        telegraphSec: e.isMiniboss ? 0.68 : 0.72,
        activeSec: 0.44,
        halfWidth: e.isMiniboss ? 10 : 8,
        damage: wireAtk.damage,
        accuracy: wireAtk.accuracy,
        isBoss: Boolean(e.isMiniboss),
      });

      if (e.isMiniboss) {
        // Miniboss lays a crossed second tripwire 140px offset to form a stained-glass X-gate
        const x1b = Math.max(46, Math.min(WORLD_W - 46, px + dx * 0.95));
        const x2b = Math.max(46, Math.min(WORLD_W - 46, px - dx * 0.95));
        world.prismTripwires.push({
          ownerEnemyId: e.id,
          ownerKind: 'light_seraph_ragdoll',
          x1: x1b,
          y1,
          x2: x2b,
          y2,
          age: 0,
          telegraphSec: 0.88,
          activeSec: 0.42,
          halfWidth: 9,
          damage: wireAtk.damage,
          accuracy: wireAtk.accuracy,
          isBoss: true,
        });
      }

      soundEngine.playPrismLock();
      e.recoilTimer = 0.16;
      e.fireCooldown = Math.max(1.25, (e.isMiniboss ? 1.55 : 1.95) / cadence);
    } else {
      // Follow-up twin aimed prism lances flanking Barnaby's vector
      const atk = getScaledEnemyAttack('light_prism_wire', e.level, e.isElite || e.isMiniboss);
      const count = e.isMiniboss ? 4 : e.isElite ? 3 : 2;
      const spread = e.isMiniboss ? 0.56 : 0.34;
      for (let i = 0; i < count; i += 1) {
        const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
        const a = angleToPlayer + frac * spread;
        spawnEnemyBullet(
          world,
          e.x + Math.cos(a) * 18,
          e.y + Math.sin(a) * 18,
          a,
          248 * cadence,
          ENEMY_BULLET_RADII.prism_lance,
          'prism_lance',
          { ...atk, damage: Math.round(atk.damage * 0.84) },
          4.4,
          undefined,
          undefined,
          false,
          'light_seraph_ragdoll'
        );
      }
      e.recoilTimer = 0.16;
      e.fireCooldown = Math.max(1.1, (e.isMiniboss ? 1.4 : 1.78) / cadence);
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    ctx.world.prismTripwires = ctx.world.prismTripwires.filter((w) => w.ownerEnemyId !== e.id);
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const jolt = computeHitJolt(e);
    const glide = Math.sin(totalTime * 4.6 + e.id) * 3.8;
    const preCharge = computePreFireCharge(e, 0.34);
    const drawW = e.isMiniboss ? 92 : e.isElite ? 76 : 64;
    const drawH = drawW * (sprite.height / sprite.width);
    const oy = -drawH * sprite.pivotY;

    ctx.save();
    ctx.translate(jolt.jitterX, glide + rec.kickY - preCharge * 3.0);
    ctx.rotate(Math.max(-0.22, Math.min(0.22, e.vx * 0.0011)));
    ctx.scale(
      spawnS * rec.scaleX * jolt.scaleX * (1 + preCharge * 0.08),
      spawnS * rec.scaleY * jolt.scaleY * (1 - preCharge * 0.07)
    );
    const seraphFrame =
      (e.recoilTimer ?? 0) > 0
        ? 2
        : e.telegraphTimer > 0 || preCharge > 0.12 || Math.sin(totalTime * 6.5 + e.id) > 0.25
          ? 1
          : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      seraphFrame
    );
    if (preCharge > 0.08) {
      drawPreFireGlint(ctx, 0, oy + drawH * 0.86, preCharge, '#FDE047', e.isMiniboss ? 10 : 7.5);
    }
    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#FDE047', e.isMiniboss ? 13 : 9);
    }
    ctx.restore();
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, e.radius);
    ctx.lineTo(-e.radius * 1.15, -e.radius * 0.5);
    ctx.lineTo(0, -e.radius * 0.85);
    ctx.lineTo(e.radius * 1.15, -e.radius * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
};

/**
 * 2. Bastion British Shorthair (`light_bastion_shorthair`) — Shielded Wall-Ricochet Cruiser.
 *
 * Uniqueness contract:
 * - Carries an active Rotating Frontal Solar Shield Arc (`bastionShieldAngle`, `bastionShieldHalfArc`),
 *   deflecting non-piercing frontal player fire while Piercing, Beam, AoE/DoT, and flank shots bypass!
 * - Fires Wall-Ricochet Sun-Discs (`style: 'solar_disc'`, `bouncesRemaining: 1`) angled toward
 *   left/right arena walls so rebounding discs catch horizontal strafers from off-angle corridors.
 */
export const lightBastionShorthairHandler: EnemyArchetypeHandler = {
  kind: 'light_bastion_shorthair',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 36 : isElite ? 29 : 25),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1850 : isElite ? 580 : 290),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.light_bastion_shorthair,
  getInitialFireCooldown: () => 1.05 + Math.random() * 0.55,

  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 165 + Math.random() * 140, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const world = ctx.world;
    const cadence = getLightCadenceMult(world.lightCrown, world.isEternalLightRun);

    // Initialize & smoothly rotate frontal Solar Shield Arc (slow turn speed lets players flank it!)
    if (e.bastionShieldAngle === undefined) {
      e.bastionShieldAngle = angleToPlayer;
      e.bastionShieldHalfArc = e.isMiniboss ? 0.92 : 0.84; // ~96-105° frontal arc
    }
    let shieldDiff = angleToPlayer - e.bastionShieldAngle;
    while (shieldDiff > Math.PI) shieldDiff -= Math.PI * 2;
    while (shieldDiff < -Math.PI) shieldDiff += Math.PI * 2;
    const maxTurn = (e.isMiniboss ? 1.15 : 1.02) * dt;
    e.bastionShieldAngle += Math.max(-maxTurn, Math.min(maxTurn, shieldDiff));

    // Steady heavy cathedral bastion patrol across mid-arena
    const desiredX = Math.max(
      world.arenaBounds.minX + 140,
      Math.min(world.arenaBounds.maxX - 140, e.targetX + Math.sin(e.stateTimer * 0.52 + e.id) * 145)
    );
    const desiredY = Math.max(
      world.arenaBounds.minY + 110,
      Math.min(world.arenaBounds.maxY - 96, e.targetY + Math.cos(e.stateTimer * 0.44 + e.id) * 42)
    );
    e.vx = (desiredX - e.x) * 1.9;
    e.vy = (desiredY - e.y) * 1.9;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.angle = e.bastionShieldAngle;

    if (!canFire) return 'keep';

    e.fireCooldown -= dt;
    if (e.fireCooldown > 0) return 'keep';

    const atk = getScaledEnemyAttack('light_sun_disc', e.level, e.isElite || e.isMiniboss);
    const step = (e.bossStepIndex ?? 0) % 2;
    e.bossStepIndex = step + 1;

    if (step === 0) {
      // Twin Wall-Ricochet Sun-Discs fired at steep flank angles to bank off left & right cathedral walls!
      const bankAngles = e.isMiniboss
        ? [0.44, Math.PI - 0.44, angleToPlayer]
        : [0.52, Math.PI - 0.52];
      for (const a of bankAngles) {
        spawnEnemyBullet(
          world,
          e.x + Math.cos(a) * 24,
          e.y + Math.sin(a) * 24,
          a,
          236 * cadence,
          ENEMY_BULLET_RADII.solar_disc,
          'solar_disc',
          atk,
          5.6,
          undefined,
          undefined,
          false,
          'light_bastion_shorthair',
          { bouncesRemaining: 1 }
        );
      }
      spawnExplosionParticles(world, e.x, e.y, '#F5B041', 6);
      e.recoilTimer = 0.17;
      e.fireCooldown = Math.max(1.35, (e.isMiniboss ? 1.65 : 2.15) / cadence);
    } else {
      // Direct aimed Sun-Disc + flanking bank discs
      const spreadAngles = e.isMiniboss
        ? [angleToPlayer - 0.36, angleToPlayer, angleToPlayer + 0.36]
        : [angleToPlayer - 0.28, angleToPlayer, angleToPlayer + 0.28];
      for (const a of spreadAngles) {
        spawnEnemyBullet(
          world,
          e.x + Math.cos(a) * 22,
          e.y + Math.sin(a) * 22,
          a,
          224 * cadence,
          ENEMY_BULLET_RADII.solar_disc,
          'solar_disc',
          atk,
          5.2,
          undefined,
          undefined,
          false,
          'light_bastion_shorthair',
          { bouncesRemaining: 1 }
        );
      }
      e.recoilTimer = 0.17;
      e.fireCooldown = Math.max(1.4, (e.isMiniboss ? 1.75 : 2.2) / cadence);
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 3.8);
    const jolt = computeHitJolt(e);
    const bob = Math.sin(totalTime * 2.8 + e.id) * 2.6;
    const preCharge = computePreFireCharge(e, 0.34);
    const drawW = e.isMiniboss ? 102 : e.isElite ? 84 : 72;
    const drawH = drawW * (sprite.height / sprite.width);
    const oy = -drawH * sprite.pivotY;

    ctx.save();
    ctx.translate(jolt.jitterX, bob + rec.kickY - preCharge * 2.6);
    ctx.scale(
      spawnS * rec.scaleX * jolt.scaleX * (1 + preCharge * 0.08),
      spawnS * rec.scaleY * jolt.scaleY * (1 - preCharge * 0.07)
    );
    const bastionFrame =
      (e.recoilTimer ?? 0) > 0
        ? 2
        : e.telegraphTimer > 0 || preCharge > 0.12
          ? 1
          : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      bastionFrame
    );
    if (preCharge > 0.08) {
      drawPreFireGlint(ctx, 0, oy + drawH * 0.86, preCharge, '#F5B041', e.isMiniboss ? 11 : 8);
    }
    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#F5B041', e.isMiniboss ? 14 : 10);
    }
    ctx.restore();
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

/**
 * 3. Oracle Birman (`light_oracle_birman`) — Procession & Curving Solar Sickle Caster.
 *
 * Uniqueness contract:
 * - Hovers in graceful vertical figure-eights at mid-upper airspace.
 * - Calls a Procession (`world.processions`): columns of light that strike the sky in a beat of three.
 *   One at a time; while another runs she throws sickles instead.
 * - Only as an ace she still casts the Imploding Notched Halo-Mine (`world.haloMines`).
 * - Fires Velocity-Ramping Solar Sickles (`style: 'solar_sickle'`) that launch slowly,
 *   brake mid-lane, then curve sharply at high velocity.
 */
export const lightOracleBirmanHandler: EnemyArchetypeHandler = {
  kind: 'light_oracle_birman',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 27 : 23),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1750 : isElite ? 550 : 270),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.light_oracle_birman,
  getInitialFireCooldown: () => 1.0 + Math.random() * 0.55,

  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 138 + Math.random() * 125, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const world = ctx.world;
    const cadence = getLightCadenceMult(world.lightCrown, world.isEternalLightRun);
    const t = e.stateTimer * 0.9 * cadence + e.id;
    const desiredX = Math.max(world.arenaBounds.minX + 125, Math.min(world.arenaBounds.maxX - 125, e.targetX + Math.sin(t) * 140));
    const desiredY = Math.max(world.arenaBounds.minY + 92, Math.min(world.arenaBounds.maxY - 92, e.targetY + Math.sin(t * 2) * 58));

    e.vx = (desiredX - e.x) * 2.4;
    e.vy = (desiredY - e.y) * 2.4;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.angle = angleToPlayer;

    if (!canFire) return 'keep';

    e.fireCooldown -= dt;
    if (e.fireCooldown > 0) return 'keep';

    const step = (e.bossStepIndex ?? 0) % 2;
    e.bossStepIndex = step + 1;

    if (step === 0 && !e.isMiniboss && canStartProcession(world)) {
      startProcession(world, e);
      soundEngine.playHaloMineChime();
      e.recoilTimer = 0.17;
      e.fireCooldown = 2.35 / cadence;
    } else if (step === 0 && e.isMiniboss) {
      // Deploy an Imploding Notched Halo-Mine wide around Barnaby's flight vector, collapsing inward!
      const haloAtk = getScaledEnemyAttack('light_halo_mine', e.level, e.isElite || e.isMiniboss);
      spawnImplodingHalo(world, e, {
        startRadius: 230,
        speed: 155 * cadence,
        telegraphSec: 0.56,
        damage: haloAtk.damage,
        accuracy: haloAtk.accuracy,
        isBoss: true,
      });
      soundEngine.playHaloMineChime();
      e.recoilTimer = 0.17;
      e.fireCooldown = Math.max(1.45, 1.8 / cadence);
    } else {
      // Twin-arc Velocity-Ramping Solar Sickles: launch slow, brake mid-lane, then curve sharply inward!
      const sickleAtk = getScaledEnemyAttack('light_solar_sickle', e.level, e.isElite || e.isMiniboss);
      const pairs = e.isMiniboss ? 2 : 1;
      for (let pIdx = 0; pIdx < pairs; pIdx += 1) {
        const spreadOffset = 0.56 + pIdx * 0.28;
        for (const side of [-1, 1]) {
          const launchAngle = angleToPlayer + side * spreadOffset;
          spawnEnemyBullet(
            world,
            e.x + Math.cos(launchAngle) * 20,
            e.y + Math.sin(launchAngle) * 20,
            launchAngle,
            148 * cadence,
            ENEMY_BULLET_RADII.solar_sickle,
            'solar_sickle',
            sickleAtk,
            5.0,
            undefined,
            undefined,
            false,
            'light_oracle_birman',
            {
              sickleBrakeAt: 0.54 + pIdx * 0.14,
              sickleCurveRad: -side * 0.78, // curves sharply inward across Barnaby's lane!
              sickleAccelSpeed: 292 * cadence,
            }
          );
        }
      }
      e.recoilTimer = 0.17;
      e.fireCooldown = Math.max(1.25, (e.isMiniboss ? 1.65 : 2.05) / cadence);
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    ctx.world.haloMines = ctx.world.haloMines.filter((h) => h.ownerEnemyId !== e.id);
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.2);
    const jolt = computeHitJolt(e);
    const hover = Math.sin(totalTime * 3.8 + e.id) * 4.5;
    const preCharge = computePreFireCharge(e, 0.34);
    const drawW = e.isMiniboss ? 96 : e.isElite ? 78 : 66;
    const drawH = drawW * (sprite.height / sprite.width);
    const oy = -drawH * sprite.pivotY;

    ctx.save();
    ctx.translate(jolt.jitterX, hover + rec.kickY - preCharge * 2.8);
    ctx.scale(
      spawnS * rec.scaleX * jolt.scaleX * (1 + preCharge * 0.08),
      spawnS * rec.scaleY * jolt.scaleY * (1 - preCharge * 0.07)
    );
    const oracleFrame =
      (e.recoilTimer ?? 0) > 0
        ? 2
        : e.telegraphTimer > 0 || preCharge > 0.12
          ? 1
          : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      oracleFrame
    );
    if (preCharge > 0.08) {
      drawPreFireGlint(ctx, 0, oy + drawH * 0.86, preCharge, '#7DD3FC', e.isMiniboss ? 10 : 7.5);
    }
    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#FDE047', e.isMiniboss ? 13 : 9);
    }
    ctx.restore();
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#F8FAFC';
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius);
    ctx.lineTo(e.radius * 0.85, 0);
    ctx.lineTo(0, e.radius);
    ctx.lineTo(-e.radius * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
};
