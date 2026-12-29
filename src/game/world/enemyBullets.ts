/**
 * Enemy bullet pool: radii, spawning and clearing.
 */
import { CHILL_MODE_RULES } from '../ascension';
import type { EnemyBulletStyle } from '../sprites';
import { hasActiveBountyMutator } from './arenaBounds';
import { ENEMY_BULLET_CAP } from './constants';
import { spawnParticle } from './effects';
import type { EnemyKind } from './enemyTypes';
import type { EngineWorldState } from './worldTypes';

/**
 * Enemy bullet collision radii aligned honestly to the painted solid bodies in sprites.ts
 * (excluding only the soft feathered outer glow halo).
 */
export const ENEMY_BULLET_RADII: Record<EnemyBulletStyle, number> = {
  crimson_orb: 7.6,
  amber_yarn: 8.5,
  magenta_needle: 6.4,
  boss_diamond: 7.8,
  venom_orb: 7.4,
  silk_bolus: 8.4,
  crystal_fang: 6.5,
  magma_glob: 9.0,
  slag_shard: 6.5,
  pyro_ring_orb: 7.6,
  hell_ember: 7.6,
  bone_lance: 6.6,
  crimson_bolt: 7.0,
  void_shard: 6.8,
  void_orb: 8.8,
  void_lance: 7.0,
  void_star: 6.4,
  giant_yarn_ball: 168,
  gold_coin: 7.4,
  bullion_bar: 8.0,
  solar_disc: 8.2,
  solar_sickle: 7.4,
  prism_lance: 6.6,
  solar_orb: 7.6,
};

/** Global enemy projectile velocity tuning (+15% crisper bullet tempo across all foes). */
export const ENEMY_BULLET_SPEED_MULT = 1.15;

export type EnemyBulletKinematic =
  | 'linear'
  | 'wave'
  | 'sickle'
  | 'rail_accel'
  | 'lazy_seeker'
  | 'hang_mine'
  | 'boomerang'
  | 'recall'
  | 'ladder'
  | 'swell';

export interface EnemyBulletKinematicSpec {
  kind: 'rail_accel' | 'lazy_seeker' | 'hang_mine' | 'boomerang' | 'recall' | 'ladder' | 'swell';
  triggerAt: number;
  auxDuration?: number;
  speedMult?: number;
  initialSpeedMult?: number;
  turnRate?: number;
  turnBudget?: number;
  /** Owner enemy ID (used by `recall` to home back and drop on death). Falls back to `world.activeEnemyUpdateId`. */
  ownerId?: number;
  /** Brake duration at the end of outbound travel for `recall` (default 0.25s). */
  brakeDuration?: number;
  /** Number of coin-pair drops for `ladder` (default 6). */
  ladderDrops?: number;
  /** Distance offset before the first drop for `ladder` (default 0; 55 for half-step Ace offset). */
  ladderOffsetPx?: number;
  /** 0 = symmetric left+right drops, 1 = elite alternating-side zigzag drops. */
  ladderMode?: 0 | 1;
  /** Initial drop side for elite zigzag `ladder` (1 or -1). */
  ladderSide?: -1 | 1;
  /** Unscaled speed passed to `spawnEnemyBullet` for `ladder` child coins. */
  childSpeed?: number;
  /** Second unscaled speed for elite zigzag `ladder` child coins. */
  childAltSpeed?: number;
  /** Lifetime for `ladder` child coins (default 3.5s). */
  childLifetime?: number;
  /** Radius growth per px flown past `triggerAt` for `swell` (default 0.4). */
  swellRate?: number;
  /** Max radius cap for `swell` (default 75). */
  maxRadius?: number;
}

export function createZeroKinematicCounts(): Record<EnemyBulletKinematic, number> {
  return {
    linear: 0,
    wave: 0,
    sickle: 0,
    rail_accel: 0,
    lazy_seeker: 0,
    hang_mine: 0,
    boomerang: 0,
    recall: 0,
    ladder: 0,
    swell: 0,
  };
}

const HIGH_DENSITY_SPECIAL_CAP = 110;
const HIGH_DENSITY_RAIL_CAP = 140;
export const PER_KINEMATIC_ACTIVE_CAPS: Record<EnemyBulletKinematicSpec['kind'], number> = {
  lazy_seeker: 6,
  hang_mine: 6,
  boomerang: 6,
  rail_accel: 10,
  recall: 15,
  ladder: 4,
  swell: 9,
};

export interface EnemyBullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  angle: number;
  radius: number;
  /** Original radius at spawn (used by `swell` scaling in the renderer and kinematics). */
  baseRadius: number;
  lifetime: number;
  style: EnemyBulletStyle;
  damage: number;
  accuracy: number;
  isHeavy: boolean;
  isBoss: boolean;
  splitStyle?: EnemyBulletStyle;
  splitCount?: number;
  splitSpeed?: number;
  /** Optional lateral sinusoidal wave motion (used by Act 3 Pyro-Caracal wavy flame streams). */
  waveAmp: number;
  waveFreq: number;
  wavePhase: number;
  waveAge: number;
  /** True for colossal sweeping projectiles that roll through Barnaby without vanishing on contact. */
  piercesPlayer: boolean;
  /** Guards piercing projectiles so a single giant sphere hits Barnaby at most once. */
  hasHitPlayer: boolean;
  /** Cosmetic near-miss: set once this bullet has grazed Barnaby's painted wings (skim spark fired). */
  skimmed: boolean;
  /** Cosmetic 0.12s bright rim-glint timer after grazing Barnaby's wings. */
  skimFlashTimer: number;
  /** Enemy archetype that fired this projectile (for per-enemy telemetry attribution). */
  ownerKind?: EnemyKind;
  /** Enemy unit ID that fired this projectile (for `recall` homing and drop-on-death). */
  ownerId?: number;
  /** Unique serial assigned on spawn (used by `ladder` to bound active child coins per bar). */
  bulletSerial: number;
  /** Parent bar serial for coins dropped by a `ladder` bar (0 for standalone bullets). */
  parentSerial: number;
  /** Optional single arena-wall ricochet count (Bastion Shorthair & Solarius Sun-Discs). */
  bouncesRemaining: number;
  /** Aimed at the player off a wall, so its wall mark shows from launch. */
  isBankShot: boolean;
  /** Optional mid-lane brake & sharp curve kinematics (Oracle Birman Solar Sickles). */
  sickleBrakeAt: number;
  sickleAccelSpeed: number;
  sickleCurveRad: number;
  sickleAge: number;
  sickleCurved: boolean;
  /** Single-roll chaff immunity window so failed chaff clears cannot re-roll immediately. */
  chaffImmuneTimer: number;
  /** Seconds since it was fired. */
  age: number;
  /** Has bounced once under `FlightRules.bulletsReturn`; drawn pale. */
  returned: boolean;
  /** A roll already went through it, so it counts once. */
  rolledThrough: boolean;
  /** Explicit trajectory kinematic tag (flat pooled fields, zero per-frame allocations). */
  kinematic: EnemyBulletKinematic;
  kinPhaseTimer: number;
  kinStage: 0 | 1 | 2;
  kinTriggerAt: number;
  kinAuxDuration: number;
  kinSpeedMult: number;
  kinTurnRate: number;
  kinTurnBudget: number;
  kinDowngraded: boolean;
  kinDistTraveled: number;
  kinNextDropAt: number;
  kinDropsLeft: number;
  kinLadderMode: 0 | 1;
  kinLadderSide: -1 | 1;
  kinChildSpeed: number;
  kinChildAltSpeed: number;
  kinChildLifetime: number;
  kinBrakeDuration: number;
  kinSwellRate: number;
  kinMaxRadius: number;
}

export function formatEnemyBulletSource(b: EnemyBullet): string {
  if (b.ownerKind) {
    if (b.style === 'giant_yarn_ball') {
      return `${b.ownerKind}.giant_yarn_ball`;
    }
    if (b.kinematic !== 'linear') {
      return `${b.ownerKind}.shot.${b.kinematic}`;
    }
    return `${b.ownerKind}.shot`;
  }
  return b.isBoss ? `boss_${b.style}` : `bullet_${b.style}`;
}

/**
 * Checks whether an entire volley of `count` special-kinematic shots fits under the active
 * per-kinematic cap, high-density cap, and flight-rule exclusions so callers never emit mixed
 * volleys (if a volley doesn't fit, all of it flies straight).
 */
export function canFitKinematicVolley(
  world: EngineWorldState,
  kind: EnemyBulletKinematicSpec['kind'],
  count: number
): boolean {
  if (count <= 0) return true;
  const flight = world.activeEncounter?.flight;
  if ((kind === 'boomerang' || kind === 'recall') && flight?.bulletsReturn === true) {
    return false;
  }
  const densityCap = kind === 'rail_accel' ? HIGH_DENSITY_RAIL_CAP : HIGH_DENSITY_SPECIAL_CAP;
  if (world.activeEnemyBulletCount >= densityCap) {
    return false;
  }
  const cap = PER_KINEMATIC_ACTIVE_CAPS[kind];
  let activeOfKind = 0;
  for (let j = 0; j < ENEMY_BULLET_CAP; j += 1) {
    const eb = world.enemyBullets[j];
    if (eb.active && eb.kinematic === kind) {
      activeOfKind += 1;
      if (activeOfKind + count > cap) return false;
    }
  }
  return activeOfKind + count <= cap;
}

/** True while the given enemy has at least one `recall` coin hanging in mid-air (`kinStage === 1`). */
export function hasHangingRecallCoins(world: EngineWorldState, ownerId: number): boolean {
  if (world.activeEnemyBulletCount <= 0) return false;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (b.active && b.kinematic === 'recall' && b.ownerId === ownerId && b.kinStage === 1) {
      return true;
    }
  }
  return false;
}

/**
 * Drops a dying cat's `recall` coins at once: they deactivate immediately (cannot hurt) and
 * turn into falling grey coin particles.
 */
export function dropRecallCoinsForOwner(world: EngineWorldState, ownerId: number): number {
  let dropped = 0;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active || b.kinematic !== 'recall' || b.ownerId !== ownerId) continue;
    b.active = false;
    world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
    dropped += 1;
    spawnParticle(
      world,
      b.x,
      b.y,
      b.vx * 0.12 + (Math.random() - 0.5) * 24,
      85 + Math.random() * 35,
      Math.max(4.5, b.radius * 0.72),
      0.48,
      '#94A3B8',
      0.96,
      'coin',
      b.angle,
      (Math.random() - 0.5) * 10
    );
    spawnParticle(world, b.x, b.y, 0, 20, 2.4, 0.24, '#CBD5E1', 0.9, 'smoke');
  }
  return dropped;
}

export function spawnEnemyBullet(
  world: EngineWorldState,
  x: number,
  y: number,
  angle: number,
  speed: number,
  radius: number,
  style: EnemyBulletStyle,
  attack: { damage: number; accuracy: number; isHeavy: boolean; isBoss: boolean },
  lifetime = 6.5,
  splitSpec?: { style: EnemyBulletStyle; count: number; speed: number },
  waveSpec?: { amp: number; freq: number; phase?: number },
  piercesPlayer = false,
  ownerKind?: EnemyKind,
  celestialSpec?: {
    bouncesRemaining?: number;
    isBankShot?: boolean;
    sickleBrakeAt?: number;
    sickleAccelSpeed?: number;
    sickleCurveRad?: number;
  },
  kinematicSpec?: EnemyBulletKinematicSpec
): EnemyBullet | null {
  const enc = world.activeEncounter;
  const flight = enc?.flight;
  const bulletCap = enc?.chillMode
    ? Math.min(
        flight?.maxEnemyBullets ?? CHILL_MODE_RULES.maxEnemyBullets,
        CHILL_MODE_RULES.maxEnemyBullets
      )
    : flight?.maxEnemyBullets;
  if (bulletCap && world.activeEnemyBulletCount >= bulletCap) return null;
  const skipBossShell =
    flight?.skipEveryBossShell ?? (enc?.chillMode ? CHILL_MODE_RULES.skipEveryBossShell : undefined);
  if (skipBossShell && attack.isBoss) {
    world.bossShellCount += 1;
    if (world.bossShellCount % skipBossShell === 0) return null;
  }

  // Centralized global & per-kinematic guardrails
  let resolvedKinematic: EnemyBulletKinematic = 'linear';
  let kinDowngraded = false;
  if (kinematicSpec) {
    const reqKind = kinematicSpec.kind;
    if ((reqKind === 'boomerang' || reqKind === 'recall') && flight?.bulletsReturn === true) {
      kinDowngraded = true;
    } else {
      const densityCap =
        reqKind === 'rail_accel' ? HIGH_DENSITY_RAIL_CAP : HIGH_DENSITY_SPECIAL_CAP;
      if (world.activeEnemyBulletCount >= densityCap) {
        kinDowngraded = true;
      } else {
        const cap = PER_KINEMATIC_ACTIVE_CAPS[reqKind];
        let activeOfKind = 0;
        for (let j = 0; j < ENEMY_BULLET_CAP; j += 1) {
          const eb = world.enemyBullets[j];
          if (eb.active && eb.kinematic === reqKind) {
            activeOfKind += 1;
            if (activeOfKind >= cap) break;
          }
        }
        if (activeOfKind >= cap) {
          kinDowngraded = true;
        } else {
          resolvedKinematic = reqKind;
        }
      }
    }
  } else if (celestialSpec?.sickleBrakeAt && celestialSpec.sickleBrakeAt > 0) {
    resolvedKinematic = 'sickle';
  } else if (waveSpec && waveSpec.amp > 0 && waveSpec.freq > 0) {
    resolvedKinematic = 'wave';
  }

  const overcharged = hasActiveBountyMutator(world, 'overcharged_munitions');
  const effectiveSpeed = speed * ENEMY_BULLET_SPEED_MULT * (overcharged ? 1.16 : 1.0);
  const effectiveDamage = overcharged
    ? Math.max(1, Math.round(attack.damage * 1.14))
    : attack.damage;
  const blockRicochet =
    resolvedKinematic === 'hang_mine' ||
    resolvedKinematic === 'boomerang' ||
    resolvedKinematic === 'rail_accel' ||
    resolvedKinematic === 'recall' ||
    resolvedKinematic === 'ladder' ||
    resolvedKinematic === 'swell';
  const ricochetExtra =
    !blockRicochet &&
    attack.isHeavy &&
    !celestialSpec?.bouncesRemaining &&
    hasActiveBountyMutator(world, 'ricochet_walls')
      ? 1
      : 0;
  const bvx = Math.cos(angle) * effectiveSpeed;
  const bvy = Math.sin(angle) * effectiveSpeed;
  const initSpeedMult =
    resolvedKinematic === 'rail_accel' ? (kinematicSpec?.initialSpeedMult ?? 0.42) : 1;
  const resolvedOwner = ownerKind ?? world.activeEnemyUpdateKind ?? undefined;
  const resolvedOwnerId =
    kinematicSpec?.ownerId ?? (world.activeEnemyUpdateId !== null ? world.activeEnemyUpdateId : undefined);
  const resolvedTriggerAt = kinematicSpec && !kinDowngraded ? kinematicSpec.triggerAt : 0;
  const resolvedAuxDuration = kinematicSpec && !kinDowngraded ? (kinematicSpec.auxDuration ?? 0) : 0;
  const resolvedLifetime =
    resolvedKinematic === 'hang_mine'
      ? Math.min(lifetime, resolvedTriggerAt + Math.max(0.25, resolvedAuxDuration))
      : lifetime;

  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) {
      b.active = true;
      b.x = x;
      b.y = y;
      b.angle = angle;
      b.vx = bvx * initSpeedMult;
      b.vy = bvy * initSpeedMult;
      b.baseVx = bvx;
      b.baseVy = bvy;
      b.radius = radius;
      b.baseRadius = radius;
      b.style = style;
      b.damage = effectiveDamage;
      b.accuracy = attack.accuracy;
      b.isHeavy = attack.isHeavy;
      b.isBoss = attack.isBoss;
      b.lifetime = resolvedLifetime;
      b.splitStyle = splitSpec?.style;
      b.splitCount = splitSpec?.count ?? 0;
      b.splitSpeed = splitSpec?.speed ?? 0;
      b.waveAmp = waveSpec?.amp ?? 0;
      b.waveFreq = waveSpec?.freq ?? 0;
      b.wavePhase = waveSpec?.phase ?? 0;
      b.waveAge = 0;
      b.piercesPlayer = piercesPlayer;
      b.hasHitPlayer = false;
      b.skimmed = false;
      b.skimFlashTimer = 0;
      b.ownerKind = resolvedOwner;
      b.ownerId = resolvedOwnerId;
      b.bulletSerial = world.nextEnemyBulletSerial++;
      b.parentSerial = 0;
      b.bouncesRemaining = blockRicochet ? 0 : (celestialSpec?.bouncesRemaining ?? 0) + ricochetExtra;
      b.isBankShot = celestialSpec?.isBankShot ?? false;
      b.sickleBrakeAt = celestialSpec?.sickleBrakeAt ?? 0;
      b.sickleAccelSpeed = celestialSpec?.sickleAccelSpeed ?? 0;
      b.sickleCurveRad = celestialSpec?.sickleCurveRad ?? 0;
      b.sickleAge = 0;
      b.sickleCurved = false;
      b.chaffImmuneTimer = 0;
      b.age = 0;
      b.returned = false;
      b.rolledThrough = false;
      b.kinematic = resolvedKinematic;
      b.kinPhaseTimer = 0;
      b.kinStage = 0;
      b.kinTriggerAt = resolvedTriggerAt;
      b.kinAuxDuration = resolvedAuxDuration;
      b.kinSpeedMult = kinematicSpec && !kinDowngraded ? (kinematicSpec.speedMult ?? 1) : 1;
      b.kinTurnRate = kinematicSpec && !kinDowngraded ? (kinematicSpec.turnRate ?? 0) : 0;
      b.kinTurnBudget = kinematicSpec && !kinDowngraded ? (kinematicSpec.turnBudget ?? 0) : 0;
      b.kinDowngraded = kinDowngraded;
      b.kinDistTraveled = 0;
      if (resolvedKinematic === 'ladder' && kinematicSpec) {
        const dropInterval = Math.max(10, resolvedTriggerAt);
        const offsetPx = Math.max(0, Math.min(dropInterval - 1, kinematicSpec.ladderOffsetPx ?? 0));
        b.kinNextDropAt = dropInterval - offsetPx;
        b.kinDropsLeft = kinematicSpec.ladderDrops ?? 6;
        b.kinLadderMode = kinematicSpec.ladderMode ?? 0;
        b.kinLadderSide = kinematicSpec.ladderSide ?? 1;
        b.kinChildSpeed = kinematicSpec.childSpeed ?? 90 / ENEMY_BULLET_SPEED_MULT;
        b.kinChildAltSpeed = kinematicSpec.childAltSpeed ?? 140 / ENEMY_BULLET_SPEED_MULT;
        b.kinChildLifetime = kinematicSpec.childLifetime ?? 3.5;
      } else {
        b.kinNextDropAt = 0;
        b.kinDropsLeft = 0;
        b.kinLadderMode = 0;
        b.kinLadderSide = 1;
        b.kinChildSpeed = 0;
        b.kinChildAltSpeed = 0;
        b.kinChildLifetime = 0;
      }
      b.kinBrakeDuration =
        resolvedKinematic === 'recall' && kinematicSpec
          ? Math.max(0.05, kinematicSpec.brakeDuration ?? 0.25)
          : 0.25;
      b.kinSwellRate =
        resolvedKinematic === 'swell' && kinematicSpec ? (kinematicSpec.swellRate ?? 0.4) : 0;
      b.kinMaxRadius =
        resolvedKinematic === 'swell' && kinematicSpec ? (kinematicSpec.maxRadius ?? 75) : radius;
      world.activeEnemyBulletCount += 1;
      world.metrics.enemyShotsFired += 1;
      world.metrics.kinematicShotsFired[resolvedKinematic] += 1;
      if (kinDowngraded) {
        world.metrics.kinematicDowngraded += 1;
      }
      return b;
    }
  }
  return null;
}

export function clearEnemyBulletsNear(
  world: EngineWorldState,
  cx: number,
  cy: number,
  radius: number
): void {
  const r2 = radius * radius;
  const isFullWipe = radius >= 300;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;
    // Small on-hit invuln/relic clears should not vanish a colossal rolling boss sphere mid-flight
    if (!isFullWipe && b.piercesPlayer && b.radius >= 60) continue;
    const dx = b.x - cx;
    const dy = b.y - cy;
    if (dx * dx + dy * dy <= r2) {
      b.active = false;
      world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
      spawnParticle(world, b.x, b.y, 0, 0, 3, 0.22, '#FDA4AF', 0.9);
    }
  }
}
