/**
 * Pooled bullet emitter.
 */
import {
  EngineWorldState,
  MAX_SPAWNS_PER_FRAME,
  PLAYER_BULLET_CAP,
  PlayerBullet,
  WORLD_H,
  WORLD_W,
  findNearestEnemy,
  hasActiveBountyMutator,
  resetPlayerBulletExperimentalFields,
  spawnExplosionParticles,
  spawnParticle,
} from '../engineState';
import type { CastNode } from '../types';
import { firesFlakShell, loadFlakShell } from './flakBurst';
import { startBoomerang } from './boomerangFlight';
import { MAX_ORB_REAIMS } from './ballLightning';
import { acquirePlayerBullet, releasePlayerBullet } from './bulletPool';
import type { ResolvedCast } from './castTypes';
import { launchCarriedOrbiters } from './emitCast';
import { feedLivingWeapon } from './livingWeapons';
import { spireDamageScale, spireRadiusScale } from './cryoOrdnance';
import { startOrbit } from './orbitFlight';

interface BulletVolley {
  /** Bullets that fit the pool and per-archetype caps. */
  count: number;
  /** Bullets per logical cast: 2 for pincer pairs, the swarm size for wasps, else 1. */
  subPerCast: number;
  /** True when overflow was folded into fewer, stronger bullets. */
  compressed: boolean;
  compressionRatio: number;
  pincerFocusDist: number;
  spireFocusDist: number;
  pincerCastId: number;
}

interface BulletShot {
  index: number;
  angle: number;
  spawnX: number;
  spawnY: number;
  pincerSide: -1 | 0 | 1;
}

/** Emits every pooled archetype, folding whatever exceeds the caps into overcharged bullets. */
export function emitBullets(world: EngineWorldState, cast: ResolvedCast): void {
  if (feedLivingWeapon(world, cast)) return;
  const {
    node,
    originX,
    originY,
    baseAngle,
    requested,
    totalSpreadRad,
    fanFloorScale,
    conditionalDmgMult,
  } = cast;
  const isGlacialPincer = node.projectileType === 'glacial_pincer';
  const isBlightWasp = node.projectileType === 'blight_wasp';
  const isCryoSpireCast = node.projectileType === 'cryo_spire';
  const isBallLightningCast = node.projectileType === 'ball_lightning';
  const subPerCast = isGlacialPincer
    ? 2
    : isBlightWasp
      ? Math.max(1, node.waspSwarmCount || 3)
      : 1;
  const isShell = firesFlakShell(node);
  const effectiveRequested = isShell ? 1 : requested * subPerCast;

  const remainingBudget = Math.max(0, MAX_SPAWNS_PER_FRAME - world.spawnsThisFrame);
  const remainingPool = Math.max(0, PLAYER_BULLET_CAP - world.activePlayerBulletCount);
  const perCastCap = isBlightWasp
    ? 9
    : isCryoSpireCast || isBallLightningCast
      ? 1
      : effectiveRequested;
  let maxEmittable = Math.min(effectiveRequested, perCastCap, remainingBudget, remainingPool);
  if (isGlacialPincer && maxEmittable >= 2) {
    maxEmittable = Math.floor(maxEmittable / 2) * 2;
  } else if (isGlacialPincer && maxEmittable < 2) {
    maxEmittable = 0;
  }

  const overchargeBonus = world.castPlan?.overchargeBonus ?? 0.1;

  if (maxEmittable <= 0) {
    // Fold full overflow damage into an existing active player bullet near origin!
    world.overchargeEvents += 1;
    if (world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
      world.apexCapacitorSurgeTimer = 1.5;
    }
    const foldedDamage =
      node.damage * conditionalDmgMult * requested * (1 + overchargeBonus);
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
      const b = world.playerBullets[i];
      if (b.active) {
        b.damage += Math.round(foldedDamage);
        b.overchargeLevel = Math.min(4, b.overchargeLevel + 1);
        break;
      }
    }
    return;
  }

  const compressed = maxEmittable < effectiveRequested;
  const compressionRatio = compressed
    ? isBallLightningCast
      ? Math.min(2.6, 1 + (effectiveRequested - 1) * 0.55)
      : (isCryoSpireCast ? spireDamageScale(effectiveRequested) : effectiveRequested / maxEmittable) *
        (1 + overchargeBonus)
    : 1;
  if (compressed && !isBallLightningCast) {
    world.overchargeEvents += 1;
    if (world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
      world.apexCapacitorSurgeTimer = 1.5;
    }
  }

  const perpX = -Math.sin(baseAngle);
  const perpY = Math.cos(baseAngle);
  const wingSpan =
    node.pattern === 'wingtip' && node.wingtipSpanPx > 0
      ? node.wingtipSpanPx * (node.depth >= 1 ? 0.6 : 1)
      : 0;
  const wingConvergeRad = ((node.wingtipConvergeDeg || 0) * Math.PI) / 180;

  const focus = resolveDeployFocus(world, cast);
  const volley: BulletVolley = {
    count: maxEmittable,
    subPerCast,
    compressed,
    compressionRatio,
    pincerFocusDist: focus.pincerFocusDist,
    spireFocusDist: focus.spireFocusDist,
    pincerCastId: isGlacialPincer ? world.nextPincerCastId++ : 0,
  };

  const carriers: PlayerBullet[] = [];
  const logicalPairs = isGlacialPincer ? Math.max(1, maxEmittable / 2) : maxEmittable;

  for (let i = 0; i < maxEmittable; i += 1) {
    let angle = baseAngle;
    let spawnX = isGlacialPincer ? focus.pincerOriginX : originX;
    let spawnY = isGlacialPincer ? focus.pincerOriginY : originY;
    const pincerSide: -1 | 0 | 1 = isGlacialPincer ? (i % 2 === 0 ? -1 : 1) : 0;
    const pairIdx = isGlacialPincer ? Math.floor(i / 2) : i;

    if (isShell) {
      angle = baseAngle;
    } else if (isGlacialPincer) {
      if (logicalPairs > 1) {
        const fanSpan = Math.max(totalSpreadRad, 0.22 * fanFloorScale * Math.min(logicalPairs - 1, 3));
        const t = pairIdx / (logicalPairs - 1) - 0.5;
        angle = baseAngle + t * fanSpan;
      } else if (totalSpreadRad > 0) {
        angle = baseAngle + (Math.random() - 0.5) * totalSpreadRad * 0.4;
      }
    } else if (isBlightWasp) {
      const frac = maxEmittable > 1 ? i / (maxEmittable - 1) - 0.5 : 0;
      const swarmSpread = Math.max(0.72, totalSpreadRad);
      angle = baseAngle + frac * swarmSpread + (Math.random() - 0.5) * 0.16;
    } else if (node.pattern === 'ring' && maxEmittable > 1) {
      angle = baseAngle + (i / maxEmittable) * Math.PI * 2;
    } else if (node.pattern === 'wingtip' && maxEmittable > 1 && wingSpan > 0) {
      const side = (i / (maxEmittable - 1)) * 2 - 1; // -1 left wingtip -> +1 right wingtip
      spawnX = Math.max(12, Math.min(WORLD_W - 12, originX + perpX * side * wingSpan));
      spawnY = Math.max(12, Math.min(WORLD_H - 12, originY + perpY * side * wingSpan));
      // Converge inward slightly so twin wingtip rounds cross at mid-range (~460px)
      angle = baseAngle - side * wingConvergeRad;
      if (totalSpreadRad > 0) {
        angle += (Math.random() - 0.5) * totalSpreadRad * 0.45;
      }
    } else if (maxEmittable > 1) {
      const fanSpan = Math.max(
        totalSpreadRad,
        0.16 * fanFloorScale * Math.min(maxEmittable - 1, 4)
      );
      const t = i / (maxEmittable - 1) - 0.5;
      angle = baseAngle + t * fanSpan;
    } else if (totalSpreadRad > 0) {
      angle = baseAngle + (Math.random() - 0.5) * totalSpreadRad;
    }

    const slot = acquirePlayerBullet(world);
    if (!slot) break;

    world.spawnsThisFrame += 1;
    initBullet(world, slot, cast, volley, { index: i, angle, spawnX, spawnY, pincerSide });
    slot.boomerangTurnsLeft = node.boomerangTurns;
    if (isShell) {
      loadFlakShell(slot, node, requested, totalSpreadRad);
    } else if (node.orbits) {
      const startAngle = baseAngle + (i / maxEmittable) * Math.PI * 2;
      startOrbit(world, slot, node, cast.orbitCarrier, startAngle);
    } else if (node.boomerangTurns > 0) startBoomerang(slot);
    if (slot.triggers.length > 0) carriers.push(slot);
    if (node.projectileType === 'mine') {
      world.activeMineCount += 1;
    } else if (world.activePlayerBulletCount < 240 && i < 3) {
      spawnMuzzleSparks(world, cast, angle, compressed);
    }
  }

  if (carriers.length > 0) {
    for (const trig of cast.effectiveTriggers) {
      if (trig.event === 'onLaunch') launchCarriedOrbiters(world, trig, carriers, cast.onEnemyDeath);
    }
  }

  if (world.activePlayerBulletCount > world.peakBullets) {
    world.peakBullets = world.activePlayerBulletCount;
  }
}

/** Distance at which Glacial Pincers clap or a Cryo-Spire anchors, resolved once per cast. */
function resolveDeployFocus(
  world: EngineWorldState,
  cast: ResolvedCast
): {
  pincerFocusDist: number;
  pincerOriginX: number;
  pincerOriginY: number;
  spireFocusDist: number;
} {
  const { node, originX, originY, baseAngle, ignoreEnemyId } = cast;
  const isGlacialPincer = node.projectileType === 'glacial_pincer';
  const isCryoSpireCast = node.projectileType === 'cryo_spire';
  let pincerFocusDist = 300;
  let pincerOriginX = originX;
  let pincerOriginY = originY;
  let spireFocusDist = 240;
  if (isGlacialPincer) {
    if (node.depth === 0 && (world.player.aimTargetX > 0 || world.player.aimTargetY > 0)) {
      pincerFocusDist = Math.hypot(
        world.player.aimTargetX - originX,
        world.player.aimTargetY - originY
      );
      pincerFocusDist = Math.max(155, Math.min(510, pincerFocusDist));
    } else {
      const near = findNearestEnemy(world, originX, originY, ignoreEnemyId);
      if (near) {
        pincerFocusDist = Math.max(120, Math.min(440, Math.hypot(near.x - originX, near.y - originY)));
      } else {
        pincerFocusDist = 135;
        pincerOriginX = Math.max(24, Math.min(WORLD_W - 24, originX - Math.cos(baseAngle) * pincerFocusDist));
        pincerOriginY = Math.max(24, Math.min(WORLD_H - 24, originY - Math.sin(baseAngle) * pincerFocusDist));
      }
    }
  } else if (isCryoSpireCast) {
    if (node.depth >= 1) {
      spireFocusDist = 24;
    } else if (world.player.aimTargetX > 0 || world.player.aimTargetY > 0) {
      spireFocusDist = Math.max(
        115,
        Math.min(380, Math.hypot(world.player.aimTargetX - originX, world.player.aimTargetY - originY))
      );
    } else {
      const near = findNearestEnemy(world, originX, originY, ignoreEnemyId);
      spireFocusDist = near
        ? Math.max(115, Math.min(380, Math.hypot(near.x - originX, near.y - originY)))
        : 245;
    }
  }
  return { pincerFocusDist, pincerOriginX, pincerOriginY, spireFocusDist };
}

/**
 * Fills a bullet that is not in the pool with everything a cast's hits carry (crit, elements, shred,
 * links). Rare guns shoot nothing, and strike through one of these with the usual blast code.
 */
export function writeCastToHitter(world: EngineWorldState, slot: PlayerBullet, cast: ResolvedCast): void {
  const volley: BulletVolley = {
    count: 1,
    subPerCast: 1,
    compressed: false,
    compressionRatio: 1,
    pincerFocusDist: 0,
    spireFocusDist: 0,
    pincerCastId: 0,
  };
  const shot: BulletShot = {
    index: 0,
    angle: cast.baseAngle,
    spawnX: cast.originX,
    spawnY: cast.originY,
    pincerSide: 0,
  };
  initBullet(world, slot, { ...cast, ignoreEnemyId: -1 }, volley, shot);
}

/** Writes the resolved cast into a pooled bullet. */
function initBullet(
  world: EngineWorldState,
  slot: PlayerBullet,
  cast: ResolvedCast,
  volley: BulletVolley,
  shot: BulletShot
): void {
  const {
    node,
    ignoreEnemyId,
    requested,
    conditionalDmgMult,
    resolvedCritChance,
    effectiveCritMult,
    effectiveTriggers,
    resolvedArmorShred,
    resolvedRootShotId,
    isGhost,
    relayPower,
  } = cast;
  const { index: i, angle, spawnX, spawnY, pincerSide } = shot;
  const {
    count: maxEmittable,
    subPerCast,
    compressed,
    compressionRatio,
    pincerFocusDist,
    spireFocusDist,
  } = volley;
  const isGlacialPincer = node.projectileType === 'glacial_pincer';
  const isBlightWasp = node.projectileType === 'blight_wasp';
  const isCryoSpireCast = node.projectileType === 'cryo_spire';
  slot.active = true;
  resetPlayerBulletExperimentalFields(slot);
  slot.hasBounced = world.firingFromBounce;
  slot.x = spawnX;
  slot.y = spawnY;
  slot.originX = spawnX;
  slot.originY = spawnY;
  slot.vfxSeed = Math.random() * 100;
  slot.angle = angle;
  slot.launchAngle = angle;
  // Triggered Sky-Mines deploy near the triggering impact/bounce rather than flying 115px past the target
  const launchSpd =
    node.mineTriggerRadius > 0 && node.depth >= 1
      ? Math.max(95, Math.round(node.speed * 0.42))
      : node.speed;
  slot.speed = launchSpd;
  slot.baseSpeed = launchSpd;
  slot.vx = Math.cos(angle) * launchSpd;
  slot.vy = Math.sin(angle) * launchSpd;
  slot.radius = compressed ? node.radius * 1.25 : node.radius;
  const rawDmg = Math.max(
    2,
    Math.round(node.damage * conditionalDmgMult * compressionRatio)
  );
  const dmg = isGlacialPincer ? Math.max(2, Math.round(rawDmg * 0.42)) : rawDmg;
  slot.damage = dmg;
  slot.baseDamage = dmg;
  slot.pierce = node.pierce;
  slot.bounces =
    node.bounces + (hasActiveBountyMutator(world, 'ricochet_walls') ? 1 : 0);
  slot.bounceStacks = 0;
  slot.homing = node.homing;
  slot.homingMaxTurnRad = node.homingMaxTurnRad;
  slot.homingTurnUsedRad = 0;
  slot.lifetime = node.lifetime;
  slot.age = 0;
  slot.explosionRadius = node.explosionRadius;
  slot.projectileType = node.projectileType;
  slot.sourceArchetype = node.projectileType;
  slot.isShrapnel = false;
  world.stageShotsByProjectile[node.projectileType] =
    (world.stageShotsByProjectile[node.projectileType] ?? 0) + 1;
  slot.critChance = resolvedCritChance;
  slot.critMult = effectiveCritMult;
  slot.accelMult = node.accelMult;
  slot.igniteDpsMult = node.igniteDpsMult;
  slot.igniteDuration = node.igniteDuration;
  slot.burningBonusMult = node.burningBonusMult;
  slot.chainJumps = node.chainJumps;
  slot.chainRange = node.chainRange;
  slot.chainFalloff = node.chainFalloff;
  slot.loneBonusMult = node.loneBonusMult;
  slot.bounceDamageRamp = node.bounceDamageRamp;
  slot.bounceSpeedRamp = node.bounceSpeedRamp;
  slot.maxBounceStacks = node.maxBounceStacks;
  slot.zoneRadius = node.zoneRadius;
  slot.zoneDuration = node.zoneDuration;
  slot.zoneDpsMult = node.zoneDpsMult;
  slot.zoneTriggerIcdSec = node.zoneTriggerIcdSec ?? 0.45;
  slot.returnApexSec = node.returnApexSec;
  slot.returnDamageBonus = node.returnDamageBonus;
  slot.hasReversed = false;
  slot.mineArmDelay = node.mineArmDelay;
  slot.mineTriggerRadius = node.mineTriggerRadius;
  slot.mineArmed = false;
  slot.vortexRadius = node.vortexRadius;
  slot.vortexDuration = node.vortexDuration;
  slot.vortexPullSpeed = node.vortexPullSpeed;
  slot.vortexDpsMult = node.vortexDpsMult;
  slot.vortexBossBonusMult = node.vortexBossBonusMult;
  slot.forkCount = node.forkCount;
  slot.forkDamageMult = node.forkDamageMult;
  slot.forkDepth = 0;
  slot.slagSplitCount = node.slagSplitCount;
  slot.slagDamageMult = node.slagDamageMult;
  slot.scorchedDuration = node.scorchedDuration;
  slot.scorchedBonusMult = node.scorchedBonusMult;
  slot.sunderDuration = node.sunderDuration;
  slot.sunderBonusMult = node.sunderBonusMult;
  slot.wispCount = node.wispCount;
  slot.wispDamageMult = node.wispDamageMult;
  slot.armorShredMult = resolvedArmorShred;
  slot.bounceTriggersUsed = 0;

  // Experimental projectile & modifier runtime fields
  slot.spinAngle = angle + Math.PI * 0.5;
  slot.chaffRadius = node.chaffRadius;
  slot.chaffClearCap = node.chaffClearCap;
  slot.chaffClearChance = node.chaffClearChance;
  slot.chaffDamagePerClear = node.chaffDamagePerClear;
  slot.corkscrewAmplitude = node.corkscrewAmplitude;
  slot.corkscrewFrequency = node.corkscrewFrequency;
  slot.corkscrewPhase = i % 2 === 0 ? 0 : Math.PI;
  slot.afterburnerDelay = node.afterburnerDelay;
  slot.afterburnerSpeedMult = node.afterburnerSpeedMult || 1;
  slot.afterburnerDamageBonus = node.afterburnerDamageBonus;
  slot.concussiveVulnBonus = node.concussiveVulnBonus;
  slot.staticChainJumps = node.staticChainJumps;
  slot.staticChainRange = node.staticChainRange;
  slot.staticChainDamageMult = node.staticChainDamageMult;
  slot.chargeOnHit = node.chargeOnHit;
  slot.rootShotId = resolvedRootShotId;
  if (node.projectileType === 'ball_lightning') {
    slot.ballZapInterval = node.ballZapInterval || 0.3;
    slot.ballZapRange = node.ballZapRange || 120;
    const multicastExtraTargets = Math.max(0, Math.min(2, requested - 1));
    slot.ballZapTargets = Math.min(6, Math.max(1, (node.ballZapTargets || 2) + multicastExtraTargets));
    slot.ballZapDamageMult = node.ballZapDamageMult || 0.45;
    slot.ballZapTimer = slot.ballZapInterval * 0.5;
    // ORD-R10: Bounce modifier converts into expiry re-aims; orb ignores walls & has infinite pierce
    slot.ballReaimBounces = Math.min(MAX_ORB_REAIMS, slot.bounces);
    slot.bounces = 0;
    slot.pierce = 999;
  }

  // Cryo & Corrosive experimental runtime fields
  slot.rimeStacksOnHit = node.rimeStacksOnHit;
  slot.rimeFractureCount = node.rimeFractureCount;
  slot.rimeFractureDmgMult = node.rimeFractureDmgMult;
  slot.spireRadius = Math.round(node.spireRadius * spireRadiusScale(requested));
  slot.spireShots = requested;
  slot.spirePulseInterval = node.spirePulseInterval || 0.62;
  slot.spirePulsesLeft = node.spirePulseCount;
  slot.spirePulseTimer = slot.spirePulseInterval * 0.85; // First hex pulse fires right after anchoring
  slot.spireAnchored = false;
  slot.spireNovaShards = node.spireNovaShards;
  slot.pincerSide = pincerSide;
  slot.pincerPairAngle = angle;
  slot.pincerTargetDist = isGlacialPincer
    ? pincerFocusDist
    : isCryoSpireCast
      ? spireFocusDist
      : 0;
  slot.pincerArcSpanPx = node.pincerArcSpanPx;
  slot.pincerClapBonusMult = node.pincerClapBonusMult;
  slot.pincerShatterPotency = node.pincerShatterPotency || 1;
  slot.pincerCastId = volley.pincerCastId;
  if (isGlacialPincer) {
    slot.pincerTravelTime = Math.max(0.28, pincerFocusDist / Math.max(320, launchSpd || 640));
    slot.lifetime = slot.pincerTravelTime + 0.08;
  }
  slot.pincerClapDone = false;
  slot.shatterBonusMult = node.shatterBonusMult;
  slot.shatterSplintersAdd = node.shatterSplintersAdd;
  // Blight-Wasp Swarm: lead Alpha hornet primes Corrosion and carries child triggers,
  // while wingmen hunt Corroded targets without multiplying trigger cascades.
  const isWaspWingman = isBlightWasp && i % subPerCast !== 0;
  slot.corrosiveStacksOnHit = isWaspWingman
    ? Math.max(0, node.corrosiveStacksOnHit - 1)
    : node.corrosiveStacksOnHit;
  slot.corrosiveDpsMult = node.corrosiveDpsMult;
  slot.corrosiveSplashRadius = node.corrosiveSplashRadius;
  slot.bellowsBaseRadius = slot.radius;
  slot.bellowsMaxRadius = node.bellowsMaxRadius;
  slot.waspCorrodedBonusPerStack = node.waspCorrodedBonusPerStack;
  slot.waspWeavePhase = Math.random() * Math.PI * 2;
  slot.corrosiveTickSpeedMult = node.corrosiveTickSpeedMult;
  slot.burnStackMax = node.burnStackMax;
  slot.acidStackMax = node.acidStackMax;
  slot.corrosiveBoilMult = node.corrosiveBoilMult;

  // Mythic Ordnance runtime fields
  slot.fractureDuration = node.fractureDuration;
  slot.fractureBonusMult = node.fractureBonusMult;
  slot.pierceDamageRamp = node.pierceDamageRamp;
  slot.pierceDamageRampMax = node.pierceDamageRampMax;
  slot.eliteBossBonusMult = node.eliteBossBonusMult;
  slot.piercesCompleted = 0;
  slot.resonantStatusBonusMult = node.resonantStatusBonusMult;
  slot.isMythicGhost = isGhost;
  slot.visualPower = relayPower;

  slot.depth = node.depth;
  slot.overchargeLevel = compressed ? 1 : 0;
  slot.triggers = isWaspWingman ? [] : effectiveTriggers;
  slot.timerFired = false;
  slot.pulseTimer = 0;
  slot.pulsesFired = 0;
  slot.expireFired = false;
  slot.onKillProcs = 0;
  slot.lastHitEnemyId = ignoreEnemyId;
  slot.hitEnemyIds.length = 0;
  if (ignoreEnemyId >= 0) slot.hitEnemyIds.push(ignoreEnemyId);
}

function spawnMuzzleSparks(
  world: EngineWorldState,
  cast: ResolvedCast,
  angle: number,
  compressed: boolean
): void {
  const { node, originX, originY } = cast;
  if (node.projectileType === 'arc') {
    // Crackling muzzle spark when firing Arc Spark lightning
    const sparkA = angle + (Math.random() - 0.5) * 0.9;
    const sparkSpd = 90 + Math.random() * 110;
    spawnParticle(
      world,
      originX,
      originY,
      Math.cos(sparkA) * sparkSpd,
      Math.sin(sparkA) * sparkSpd,
      2.1,
      0.14,
      compressed ? '#6EE7B7' : '#7DD3FC',
      0.9
    );
  } else if (node.projectileType === 'caustic_bellows') {
    // Pressurized chartreuse mist jet at the muzzle when venting Caustic Bellows
    for (let pIdx = 0; pIdx < 2; pIdx += 1) {
      const ventA = angle + (Math.random() - 0.5) * 0.42;
      const ventSpd = 150 + Math.random() * 140;
      spawnParticle(
        world,
        originX,
        originY,
        Math.cos(ventA) * ventSpd,
        Math.sin(ventA) * ventSpd,
        3.2,
        0.22,
        pIdx === 0 ? '#BEF264' : '#84CC16',
        0.75
      );
    }
  }
}
