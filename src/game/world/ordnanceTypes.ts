/**
 * Pooled player ordnance: bullets, zones, beams, siren drops and delayed casts.
 */
import type { CastNode, ProjectileArchetype, TriggerBinding } from '../types';

export interface PlayerBullet {
  /** Unique per launch. */
  serial: number;
  active: boolean;
  x: number;
  y: number;
  originX: number;
  originY: number;
  vfxSeed: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  baseSpeed: number;
  radius: number;
  damage: number;
  baseDamage: number;
  pierce: number;
  bounces: number;
  bounceStacks: number;
  /** Has bounced off an edge, or was thrown by a shot that did. */
  hasBounced: boolean;
  homing: number;
  homingMaxTurnRad: number;
  homingTurnUsedRad: number;
  lifetime: number;
  age: number;
  explosionRadius: number;
  projectileType: ProjectileArchetype;
  /** Originating projectile archetype for accurate DPS attribution (e.g. Flak shrapnel -> 'flak'). */
  sourceArchetype: ProjectileArchetype;
  isShrapnel: boolean;
  critChance: number;
  critMult: number;
  accelMult: number;
  igniteDpsMult: number;
  igniteDuration: number;
  burningBonusMult: number;
  chainJumps: number;
  chainRange: number;
  chainFalloff: number;
  loneBonusMult: number;
  bounceDamageRamp: number;
  bounceSpeedRamp: number;
  maxBounceStacks: number;
  zoneRadius: number;
  zoneDuration: number;
  zoneDpsMult: number;
  zoneTriggerIcdSec: number;
  returnApexSec: number;
  returnDamageBonus: number;
  hasReversed: boolean;
  launchAngle: number;
  mineArmDelay: number;
  mineTriggerRadius: number;
  mineArmed: boolean;
  vortexRadius: number;
  vortexDuration: number;
  vortexPullSpeed: number;
  vortexDpsMult: number;
  vortexBossBonusMult: number;
  forkCount: number;
  forkDamageMult: number;
  forkDepth: number;
  slagSplitCount: number;
  slagDamageMult: number;
  scorchedDuration: number;
  scorchedBonusMult: number;
  sunderDuration: number;
  sunderBonusMult: number;
  wispCount: number;
  wispDamageMult: number;
  armorShredMult: number;
  bounceTriggersUsed: number;
  // Experimental projectile & modifier runtime fields
  spinAngle: number;
  orbitRadius: number;
  orbitAngularSpeed: number;
  orbitAngle: number;
  orbitDetached: boolean;
  /** The shot this one circles. Null means the plane. */
  orbitCarrier: PlayerBullet | null;
  /** `serial` of the carrier at launch: pooled slots are reused, so a changed serial means it is gone. */
  orbitCarrierSerial: number;
  /** Seconds of flight after letting go. 0 keeps the shot on its circle until its fuse ends. */
  orbitFlightSec: number;
  boomerangTurnsLeft: number;
  /** Length of a throw. 0 for shots that do not come back. */
  boomerangThrowPx: number;
  boomerangLegPx: number;
  boomerangLegStartPx: number;
  boomerangReturning: boolean;
  boomerangHitThisLeg: boolean;
  /** Pierce the shot gets back at every turn. */
  boomerangPierce: number;
  /** Pellets a Flak shell still carries. 0 for every other shot. */
  flakPellets: number;
  flakConeRad: number;
  flownPx: number;
  flightTriggersFired: number;
  /** Reach of the cloud against enemy shots. `radius` is the canister that hits cats. */
  chaffRadius: number;
  chaffClearCap: number;
  chaffClearChance: number;
  chaffClearedCount: number;
  chaffDamagePerClear: number;
  // Cryo runtime fields
  rimeStacksOnHit: number;
  rimeFractureCount: number;
  rimeFractureDmgMult: number;
  spireRadius: number;
  /** Shots of the cast folded into this spire: sizes the crystal. */
  spireShots: number;
  spirePulseCount: number;
  spirePulseInterval: number;
  spirePulsesFired: number;
  spirePulsesLeft: number;
  spirePulseTimer: number;
  spireAnchored: boolean;
  spireNovaShards: number;
  pincerSide: number; // -1 left arc, +1 right arc, 0 inactive
  pincerPairAngle: number;
  pincerTravelTime: number;
  pincerArcSpanPx: number;
  pincerTargetDist: number;
  pincerClapDone: boolean;
  pincerClapBonusMult: number;
  pincerShatterPotency: number;
  pincerCastId: number;
  shatterBonusMult: number;
  shatterSplintersAdd: number;
  // Corrosive runtime fields
  corrosiveStacksOnHit: number;
  corrosiveDpsMult: number;
  corrosiveSplashRadius: number;
  bellowsBaseRadius: number;
  bellowsMaxRadius: number;
  waspCorrodedBonusPerStack: number;
  waspWingPhase: number;
  waspWeavePhase: number;
  corrosiveTickSpeedMult: number;
  burnStackMax: number;
  acidStackMax: number;
  corrosiveBoilMult: number;
  corkscrewAmplitude: number;
  corkscrewFrequency: number;
  corkscrewPhase: number;
  corkscrewPrevOffset: number;
  afterburnerDelay: number;
  afterburnerSpeedMult: number;
  afterburnerDamageBonus: number;
  afterburnerIgnited: boolean;
  concussiveVulnBonus: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  // Lightning Charge & Ball Lightning runtime fields (Phase 1 / ORD-R12)
  chargeOnHit: number;
  ballZapTimer: number;
  ballZapInterval: number;
  ballZapRange: number;
  ballZapTargets: number;
  ballZapDamageMult: number;
  ballReaimBounces: number;
  // Root-shot lineage ID for ORD-R6 proc budget telemetry (0 when unattributed)
  rootShotId: number;
  // Mythic Ordnance runtime fields
  fractureDuration: number;
  fractureBonusMult: number;
  pierceDamageRamp: number;
  pierceDamageRampMax: number;
  eliteBossBonusMult: number;
  piercesCompleted: number;
  resonantStatusBonusMult: number;
  isMythicGhost: boolean;
  /** Below 1 for an On-Hit payload fired before it recharged; drawn smaller and dimmer. */
  visualPower: number;
  depth: number;
  overchargeLevel: number;
  triggers: TriggerBinding[];
  timerFired: boolean;
  pulseTimer: number;
  pulsesFired: number;
  expireFired: boolean;
  onKillProcs: number;
  lastHitEnemyId: number;
  hitEnemyIds: number[];
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  bounceTriggerIcd: number;
  pinballStacks: number;
  rehitCooldownIds: number[];
  rehitCooldownUntil: number[];
}

export interface DelayedMythicCast {
  delay: number;
  node: CastNode;
  spreadScale: number;
  damageScale: number;
  suppressTriggers: boolean;
  isGhost: boolean;
  singleShotOnly: boolean;
  originOffsetX: number;
  originOffsetY: number;
  fixedOrigin?: boolean;
  fixedX?: number;
  fixedY?: number;
  fixedAngle?: number;
  rootShotId?: number;
  relayPower?: number;
  orbitCarrier?: PlayerBullet | null;
  skipDoubleStamp?: boolean;
}

export interface EvictedZoneExpirePayload {
  x: number;
  y: number;
  expireTriggers: TriggerBinding[];
  expireAimAngle: number;
  rootShotId: number;
}

export interface ZoneTriggerTransfer {
  hitTriggers?: TriggerBinding[];
  critTriggers?: TriggerBinding[];
  pulseTriggers?: TriggerBinding[];
  critChance?: number;
  hitIcdSec?: number;
  initialPulsesFired?: number;
  staticChainJumps?: number;
  staticChainRange?: number;
  staticChainDamageMult?: number;
  rootShotId?: number;
}

export interface FireZone {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  dps: number;
  age: number;
  duration: number;
  overcharged: boolean;
  seed: number;
  expireTriggers: TriggerBinding[];
  expireAimAngle: number;
  hitTriggers: TriggerBinding[];
  critTriggers: TriggerBinding[];
  pulseTriggers: TriggerBinding[];
  critChance: number;
  hitIcdSec: number;
  hitIcdRemaining: number;
  pulseTimer: number;
  pulsesFired: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  staticIcdRemaining: number;
  rootShotId: number;
}

export interface VortexZone {
  active: boolean;
  /** Opened again by Twin Mainspring. */
  isSecond: boolean;
  x: number;
  y: number;
  radius: number;
  dps: number;
  pullSpeed: number;
  bossBonusMult: number;
  age: number;
  duration: number;
  tickAccum: number;
  overcharged: boolean;
  seed: number;
  expireTriggers: TriggerBinding[];
  expireAimAngle: number;
  hitTriggers: TriggerBinding[];
  critTriggers: TriggerBinding[];
  pulseTriggers: TriggerBinding[];
  critChance: number;
  hitIcdSec: number;
  hitIcdRemaining: number;
  pulseTimer: number;
  pulsesFired: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  staticIcdRemaining: number;
  rootShotId: number;
}

export interface PlayerBeam {
  active: boolean;
  /** Up to 4 polyline points (max 3 reflections): x0,y0 -> x1,y1 -> x2,y2 -> x3,y3 -> x4,y4 */
  ptsX: number[];
  ptsY: number[];
  ptCount: number;
  width: number;
  age: number;
  maxAge: number;
  overcharged: boolean;
  /** Below 1 for an On-Hit payload fired before it recharged; drawn smaller and dimmer. */
  visualPower: number;
}

export interface SirenDrop {
  active: boolean;
  /** Below 1 for an On-Hit payload fired before it recharged; drawn smaller and dimmer. */
  visualPower: number;
  targetX: number;
  targetY: number;
  age: number;
  delay: number;
  radius: number;
  damage: number;
  critChance: number;
  critMult: number;
  armorShredMult: number;
  concussiveVulnBonus: number;
  burningBonusMult: number;
  igniteDpsMult: number;
  igniteDuration: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  chargeOnHit: number;
  chainJumps: number;
  chainRange: number;
  chainFalloff: number;
  loneBonusMult: number;
  rimeStacksOnHit: number;
  shatterBonusMult: number;
  shatterSplintersAdd: number;
  corrosiveStacksOnHit: number;
  corrosiveDpsMult: number;
  corrosiveTickSpeedMult: number;
  corrosiveBoilMult: number;
  overcharged: boolean;
  depth: number;
  rootShotId: number;
  sourceArchetype: ProjectileArchetype;
  triggers: TriggerBinding[];
  angle: number;
}
