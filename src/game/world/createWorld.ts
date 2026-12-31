/**
 * World construction and pool resets for Winghound Roguelike.
 */
import { compileFlatDefenseProfile } from '../flight/defense';
import type { RelicId } from '../types';
import { DEFAULT_ARENA_BOUNDS } from './arenaBounds';
import { initWorldClouds } from './clouds';
import {
  ENEMY_BULLET_CAP,
  FLOATING_TEXT_CAP,
  GRID_COLS,
  GRID_ROWS,
  MAX_ARC_BOLTS,
  MAX_BLAST_RINGS,
  MAX_DYING_UNITS,
  MAX_FIRE_ZONES,
  MAX_PLAYER_BEAMS,
  MAX_SIREN_DROPS,
  MAX_VORTEX_ZONES,
  PARTICLE_CAP,
  PLAYER_BULLET_CAP,
  WORLD_H,
  WORLD_W,
} from './constants';
import type {
  ArcBolt,
  BlastRing,
  DyingUnitFx,
  FloatingText,
  Particle,
} from './effectTypes';
import { createZeroKinematicCounts, type EnemyBullet } from './enemyBullets';
import type { EnemyUnit } from './enemyTypes';
import type {
  FireZone,
  PlayerBeam,
  PlayerBullet,
  SirenDrop,
  VortexZone,
} from './ordnanceTypes';
import { createBossRelicState } from '../relics/bossRelics';
import { clearLivingWeapons, createLivingWeaponsState } from '../ordnance/livingWeapons';
import { createDefaultPlayerBullet } from './playerBulletDefaults';
import type { EngineWorldState } from './worldTypes';

export function createInitialWorldState(): EngineWorldState {
  const defenseProfile = compileFlatDefenseProfile('terrier', [], [], []);

  const playerBullets: PlayerBullet[] = [];
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    playerBullets.push(createDefaultPlayerBullet());
  }

  const fireZones: FireZone[] = [];
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    fireZones.push({
      active: false,
      x: 0,
      y: 0,
      radius: 82,
      dps: 14,
      age: 0,
      duration: 2.8,
      overcharged: false,
      seed: i * 1.37,
      expireTriggers: [],
      expireAimAngle: -Math.PI / 2,
      hitTriggers: [],
      critTriggers: [],
      pulseTriggers: [],
      critChance: 0,
      hitIcdSec: 0.45,
      hitIcdRemaining: 0,
      pulseTimer: 0,
      pulsesFired: 0,
      staticChainJumps: 0,
      staticChainRange: 0,
      staticChainDamageMult: 0,
      staticIcdRemaining: 0,
      rootShotId: 0,
    });
  }

  const vortexZones: VortexZone[] = [];
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    vortexZones.push({
      active: false,
      isSecond: false,
      x: 0,
      y: 0,
      radius: 58,
      dps: 14,
      pullSpeed: 52,
      bossBonusMult: 0.2,
      age: 0,
      duration: 2.2,
      tickAccum: 0,
      overcharged: false,
      seed: i * 1.91,
      expireTriggers: [],
      expireAimAngle: -Math.PI / 2,
      hitTriggers: [],
      critTriggers: [],
      pulseTriggers: [],
      critChance: 0,
      hitIcdSec: 0.45,
      hitIcdRemaining: 0,
      pulseTimer: 0,
      pulsesFired: 0,
      staticChainJumps: 0,
      staticChainRange: 0,
      staticChainDamageMult: 0,
      staticIcdRemaining: 0,
      rootShotId: 0,
    });
  }

  const playerBeams: PlayerBeam[] = [];
  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) {
    playerBeams.push({
      active: false,
      ptsX: [0, 0, 0, 0, 0],
      ptsY: [0, 0, 0, 0, 0],
      ptCount: 0,
      width: 14,
      age: 0,
      maxAge: 0.16,
      overcharged: false,
      visualPower: 1,
    });
  }

  const sirenDrops: SirenDrop[] = [];
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    sirenDrops.push({
      active: false,
      visualPower: 1,
      targetX: 0,
      targetY: 0,
      age: 0,
      delay: 0.44,
      radius: 82,
      damage: 20,
      critChance: 0,
      critMult: 1.5,
      armorShredMult: 0.65,
      concussiveVulnBonus: 0,
      burningBonusMult: 0,
      igniteDpsMult: 0,
      igniteDuration: 0,
      staticChainJumps: 0,
      staticChainRange: 0,
      staticChainDamageMult: 0,
      chargeOnHit: 0,
      chainJumps: 0,
      chainRange: 0,
      chainFalloff: 0,
      loneBonusMult: 0,
      rimeStacksOnHit: 0,
      shatterBonusMult: 0,
      shatterSplintersAdd: 0,
      corrosiveStacksOnHit: 0,
      corrosiveDpsMult: 0,
      corrosiveTickSpeedMult: 0,
      corrosiveBoilMult: 0,
      overcharged: false,
      depth: 0,
      rootShotId: 0,
      sourceArchetype: 'siren_torpedo',
      triggers: [],
      angle: -Math.PI / 2,
    });
  }

  const arcBolts: ArcBolt[] = [];
  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) {
    arcBolts.push({
      active: false,
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 0,
      color: '#7DD3FC',
      age: 0,
      maxAge: 0.14,
      overcharged: false,
      seed: i * 2.13,
    });
  }

  const blastRings: BlastRing[] = [];
  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) {
    blastRings.push({
      active: false,
      x: 0,
      y: 0,
      maxRadius: 60,
      age: 0,
      maxAge: 0.24,
      color: '#F59E0B',
      isFriendly: true,
      shape: 'circle',
      strength: 1,
    });
  }

  const dyingUnits: DyingUnitFx[] = [];
  for (let i = 0; i < MAX_DYING_UNITS; i += 1) {
    dyingUnits.push({
      active: false,
      kind: 'tabby_scout',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 20,
      isBoss: false,
      isMiniboss: false,
      isElite: false,
      age: 0,
      anticipationSec: 0.055,
      maxAge: 0.36,
      spin: 0,
      popped: false,
      smokeAccum: 0,
    });
  }

  const enemyBullets: EnemyBullet[] = [];
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    enemyBullets.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      baseVx: 0,
      baseVy: 0,
      angle: 0,
      radius: 5,
      lifetime: 4,
      style: 'crimson_orb',
      damage: 12,
      accuracy: 100,
      isHeavy: false,
      isBoss: false,
      splitStyle: undefined,
      splitCount: 0,
      splitSpeed: 0,
      waveAmp: 0,
      waveFreq: 0,
      wavePhase: 0,
      waveAge: 0,
      piercesPlayer: false,
      hasHitPlayer: false,
      skimmed: false,
      skimFlashTimer: 0,
      ownerKind: undefined,
      ownerId: undefined,
      baseRadius: 5,
      bulletSerial: 0,
      parentSerial: 0,
      bouncesRemaining: 0,
      isBankShot: false,
      sickleBrakeAt: 0,
      sickleAccelSpeed: 0,
      sickleCurveRad: 0,
      sickleAge: 0,
      sickleCurved: false,
      chaffImmuneTimer: 0,
      age: 0,
      returned: false,
      rolledThrough: false,
      kinematic: 'linear',
      kinPhaseTimer: 0,
      kinStage: 0,
      kinTriggerAt: 0,
      kinAuxDuration: 0,
      kinSpeedMult: 1,
      kinTurnRate: 0,
      kinTurnBudget: 0,
      kinDowngraded: false,
      kinDistTraveled: 0,
      kinNextDropAt: 0,
      kinDropsLeft: 0,
      kinLadderMode: 0,
      kinLadderSide: 1,
      kinChildSpeed: 0,
      kinChildAltSpeed: 0,
      kinChildLifetime: 0,
      kinBrakeDuration: 0.25,
      kinSwellRate: 0,
      kinMaxRadius: 0,
    });
  }

  const particles: Particle[] = [];
  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    particles.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 3,
      age: 0,
      maxAge: 0.4,
      color: '#F5B041',
      drag: 0.94,
      shape: 'dot',
      angle: 0,
      spin: 0,
    });
  }

  const floatingTexts: FloatingText[] = [];
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
    floatingTexts.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: -32,
      text: '',
      color: '#F4EFE6',
      age: 0,
      maxAge: 0.75,
      scale: 1,
    });
  }

  const enemyGrid: EnemyUnit[][] = [];
  for (let i = 0; i < GRID_COLS * GRID_ROWS; i += 1) {
    enemyGrid.push([]);
  }

  const world: EngineWorldState = {
    player: {
      x: WORLD_W * 0.5,
      y: WORLD_H * 0.72,
      vx: 0,
      vy: 0,
      aimAngle: -Math.PI / 2,
      bank: 0,
      propAngle: 0,
      scarfPhase: 0,
      skimFlutterTimer: 0,
      skimFlutterSide: 1,
      hp: defenseProfile.maxHull,
      maxHp: defenseProfile.maxHull,
      shield: defenseProfile.startShield,
      maxShield: defenseProfile.startShield,
      shieldFlash: 0,
      evadeRingTimer: 0,
      invulnTimer: 0,
      dashTimer: 0,
      dashDuration: defenseProfile.dashDurationSec,
      dashDirX: 0,
      dashDirY: -1,
      dashRollSign: 1,
      dashRecoveryTimer: 0,
      dashCharges: defenseProfile.dashCharges,
      maxDashCharges: defenseProfile.dashCharges,
      dashCooldownTimer: 0,
      dashAfterimageAccum: 0,
      slipstreamIcd: 0,
      chaffSpeedTimer: 0,
      emergencyChuteUsed: false,
      fireTimer: 0.12,
      alongsideTimer: 0.12,
      castBlockCursor: 0,
      hitFlash: 0,
      recoilTimer: 0,
      webSlowed: false,
      webSlowMult: 1,
      stillnessRatio: 0,
      aimTargetX: WORLD_W * 0.5,
      aimTargetY: WORLD_H * 0.3,
      staticSiphonIcd: 0,
      esDelayTimer: 0,
      clockworkBossHits: 0,
      siphonThrottleTimer: 0,
    },
    castPlan: null,
    defenseProfile,
    ownedRelicIds: new Set<RelicId>(),
    bossRelics: createBossRelicState(),
    mineEchoes: [],
    playerBullets,
    enemyBullets,
    particles,
    floatingTexts,
    fireZones,
    vortexZones,
    arcBolts,
    blastRings,
    dyingUnits,
    playerBeams,
    sirenDrops,
    activePlayerBulletCount: 0,
    activeEnemyBulletCount: 0,
    activeMineCount: 0,
    spawnsThisFrame: 0,
    chaffClearsThisSec: 0,
    chaffClearWindowTimer: 0,
    enemyGrid,
    enemies: [],
    lootDrops: [],
    clouds: [],
    squadFireTokens: [],
    activePlaneId: 'terrier',
    activeEncounter: null,
    biomeRegularKinds: ['tabby_scout', 'calico_bomber', 'siamese_sniper'],
    nextEnemyId: 1,
    nextLootId: 1,
    wave: 1,
    totalStageWaves: 3,
    waveSpawnQueue: [],
    waveSpawnTimer: 0,
    waveClearDelay: 0,
    waveClearGraceSec: 0,
    waveBannerText: null,
    waveBannerTimer: 0,
    bossLootWindowSec: 0,
    victoryEmittedForBoss: false,
    bossIntroHoldTimer: 0,
    dialogueHold: false,
    playerEntryTimer: 0,
    victoryExitSec: 0,
    victoryExitFromY: null,
    pendingDefeatedBossKind: null,
    awaitingDefeatTalk: false,
    bossLowestHpPct: 1,
    enableBossIntroHold: true,
    bossIntroSeenIds: new Set<string>(),
    activeWaveModifier: null,
    lastWaveModifierId: null,
    stageModifierTriggered: false,
    holdZone: null,
    treasureTracker: null,
    crackedBaron: null,
    airshipEscort: null,
    stormfrontSlalom: null,
    rivalAceDuel: null,
    spawnWarnings: [],
    spawnSquad: null,
    flakZones: [],
    flakCooldown: 0,
    lavaFissures: [],
    runeSeals: [],
    webSlowZones: [],
    activeHooks: [],
    bossBeams: [],
    sanctuaryZones: [],
    mawLanterns: [],
    mawJawRails: [],
    prismTripwires: [],
    haloMines: [],
    prismPylons: [],
    solarSundials: [],
    vaultLockboxes: [],
    volatileBlasts: [],
    empSqualls: [],
    empSquallTimer: 0,
    twinLinkConduits: [],
    cardDealerLanes: [],
    cardTableCooldown: 0,
    moonEclipses: [],
    eclipseCooldown: 0,
    fencingCuts: [],
    processions: [],
    processionCooldown: 0,
    heistFlares: [],
    stormEye: null,
    mawVortexes: [],
    trick: null,
    trickRest: 3.5,
    lastTrickBy: 0,
    sirenBeacons: [],
    mawEchoPhantom: null,
    nextHookId: 1,
    swarmTriggerIcd: 0,
    swarmPackRemaining: {},
    nextSwarmPackId: 1,
    arenaBounds: { ...DEFAULT_ARENA_BOUNDS },
    crosswindTimer: 0,
    crosswindDir: 0,
    crosswindStrength: 0,
    empJamTimer: 0,
    empOverchargeTimer: 0,
    overchargeCellTimer: 0,
    scripCollectedInEncounter: 0,
    repairRivetsDroppedInEncounter: 0,
    dashesUsed: 0,
    volleyCount: 0,
    bossShellCount: 0,
    firingFromBounce: false,
    lastHitBounced: false,
    bossFinishedByBounce: false,
    safeReturnReady: false,
    safeReturnUsed: false,
    flightSky: null,
    firstVolleyFired: false,
    apexCapacitorCritCounter: 0,
    apexCapacitorSurgeTimer: 0,
    mawCatalystBossDamageMult: 1,
    mawCatalystDamageMult: 1,
    delayedMythicCasts: [],
    stageElapsedSec: 0,
    stageCombatElapsedSec: 0,
    stageDamageDealt: 0,
    stageBossCombatElapsedSec: 0,
    stageBossDamageDealt: 0,
    stageDamageByProjectile: {},
    stageShotsByProjectile: {},
    stageHitsByProjectile: {},
    stageDamageByDepth: [0, 0, 0, 0],
    stageDamageByCategory: { direct: 0, secondary: 0, dotZone: 0 },
    stageDamageTakenRaw: 0,
    stageDamageTakenHull: 0,
    stageDamageTakenShield: 0,
    stageDamageTakenBySource: {},
    stageLastDamageSource: null,
    stageHitsTaken: 0,
    stageMinHullPct: 100,
    stageWaveEvents: [],
    stageArmorBreaks: 0,
    mobTelegraphStaggerTimer: 0,
    doubleBossSpecialStaggerTimer: 0,
    isFinalMawRun: false,
    isEternalLightRun: false,
    mawSonarPulseRadius: 0,
    activeEnemyUpdateKind: null,
    activeEnemyUpdateId: null,
    nextEnemyBulletSerial: 1,
    projectileOutlines: false,
    showHitboxCore: false,
    playerProjectileOpacity: 1.0,
    screenShake: true,
    autoAimTargetId: -1,
    hitstopTimer: 0,
    shakeMagnitude: 0,
    score: 0,
    kills: 0,
    lootCollectedCount: 0,
    peakBullets: 0,
    overchargeEvents: 0,
    bossesDefeated: 0,
    fpsSmoothed: 60,
    hudEmitAccum: 0,
    totalTime: 0,
    nextRootShotId: 1,
    nextBulletSerial: 1,
    nextPincerCastId: 1,
    relayFiredAt: new Map<number, number>(),
    volleyHitCounts: new Map<number, { lastHitAt: number; enemies: Map<number, number> }>(),
    pincerClapHits: new Set<string>(),
    alternatorBonus: 0,
    alternatorResetTimer: 0,
    wingmanX: 0,
    wingmanY: 0,
    wingmanAngle: 0,
    wingmanFireTimer: 0,
    lastRollAt: -999,
    lastRollDumpAt: -999,
    livingWeapons: createLivingWeaponsState(),
    slowBurnLastAt: -999,
    metrics: {
      rootShotsFired: 0,
      childVolleysByRootShot: new Map<number, number>(),
      statusAppsTotal: 0,
      enemyShotsFired: 0,
      contactHits: 0,
      bulletsSlowed: 0,
      regularEnemySec: 0,
      regularFrozenSec: 0,
      hullDamageTaken: 0,
      kinematicShotsFired: createZeroKinematicCounts(),
      kinematicDowngraded: 0,
    },
  };

  initWorldClouds(world);
  return world;
}

export function clearWorldPools(world: EngineWorldState): void {
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) world.playerBullets[i].active = false;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) world.enemyBullets[i].active = false;
  for (let i = 0; i < PARTICLE_CAP; i += 1) world.particles[i].active = false;
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) world.floatingTexts[i].active = false;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    world.fireZones[i].active = false;
    world.fireZones[i].expireTriggers = [];
  }
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    world.vortexZones[i].active = false;
    world.vortexZones[i].expireTriggers = [];
  }
  world.mineEchoes = [];
  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) world.arcBolts[i].active = false;
  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) world.blastRings[i].active = false;
  for (let i = 0; i < MAX_DYING_UNITS; i += 1) world.dyingUnits[i].active = false;
  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) world.playerBeams[i].active = false;
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    world.sirenDrops[i].active = false;
    world.sirenDrops[i].triggers = [];
  }
  world.activePlayerBulletCount = 0;
  world.activeEnemyBulletCount = 0;
  world.activeMineCount = 0;
  world.spawnsThisFrame = 0;
  world.chaffClearsThisSec = 0;
  world.chaffClearWindowTimer = 0;
  world.delayedMythicCasts.length = 0;
  world.squadFireTokens.length = 0;
  world.nextRootShotId = 1;
  world.nextPincerCastId = 1;
  world.relayFiredAt.clear();
  world.volleyHitCounts.clear();
  world.pincerClapHits.clear();
  world.alternatorBonus = 0;
  world.alternatorResetTimer = 0;
  world.wingmanFireTimer = 0;
  world.lastRollAt = -999;
  world.lastRollDumpAt = -999;
  clearLivingWeapons(world.livingWeapons);
  world.slowBurnLastAt = -999;
  world.metrics.rootShotsFired = 0;
  world.metrics.childVolleysByRootShot.clear();
  world.metrics.statusAppsTotal = 0;
  world.metrics.enemyShotsFired = 0;
  world.metrics.contactHits = 0;
  world.metrics.bulletsSlowed = 0;
  world.metrics.regularEnemySec = 0;
  world.metrics.regularFrozenSec = 0;
  world.metrics.hullDamageTaken = 0;
  world.metrics.kinematicShotsFired = createZeroKinematicCounts();
  world.metrics.kinematicDowngraded = 0;
}
