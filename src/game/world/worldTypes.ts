/**
 * `EngineWorldState` and player, input, pickup, and callback types for Winghound Roguelike.
 */
import type { BossRelicState } from '../relics/bossRelics';
import type { MineEcho } from '../relics/twinMainspring';
import type { TrickState } from '../tricks/trickTypes';
import type { FlightSky } from '../engine/flightSky';
import type {
  CastPlan,
  CombatEncounterConfig,
  FlatDefenseProfile,
  HudSnapshot,
  InCombatPickupKind,
  ProjectileArchetype,
  Rarity,
  RelicId,
  RunStats,
  StarterPlaneId,
  WaveModifierId,
} from '../types';
import type { WaveModifierSpec } from '../waveModifiers';
import type { ArenaBounds } from './arenaBounds';
import type {
  ArcBolt,
  BlastRing,
  CloudPuff,
  DyingUnitFx,
  FloatingText,
  Particle,
} from './effectTypes';
import type { EnemyBullet, EnemyBulletKinematic } from './enemyBullets';
import type {
  EnemyHookState,
  EnemyKind,
  EnemyUnit,
  EngineActBossKind,
  SpawnEdge,
  SpawnEdgeWarning,
  TreasureCatTracker,
  WaveSpawnEntry,
} from './enemyTypes';
import type {
  BossBeamHazard,
  CardDealerLanesHazard,
  CrackedBaronDock,
  EmpSquallHazard,
  FencingCutHazard,
  FlakHazardZone,
  HaloMineHazard,
  HeistFlareHazard,
  HoldZoneState,
  LavaFissureHazard,
  MawEchoPhantomState,
  MawJawRailHazard,
  MawLanternHazard,
  MawVortexHazard,
  MoonEclipseHazard,
  PrismPylonHazard,
  PrismTripwireHazard,
  ProcessionHazard,
  RuneSealHazard,
  SanctuaryZoneHazard,
  SirenBeaconHazard,
  SolarSundialHazard,
  StormEyeHazard,
  TwinLinkConduitHazard,
  VaultLockboxHazard,
  VolatileBlastHazard,
  WebSlowHazard,
} from './hazardTypes';
import type {
  DelayedMythicCast,
  FireZone,
  PlayerBeam,
  PlayerBullet,
  SirenDrop,
  VortexZone,
} from './ordnanceTypes';

export interface LootDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  kind: InCombatPickupKind | 'shard' | 'seal' | 'signet' | 'relic' | 'module' | 'weapon' | 'cube' | 'orb';
  rarity: Rarity;
  label: string;
  amount: number;
}

export interface MoveTouchState {
  id: number;
  originX: number;
  originY: number;
  currX: number;
  currY: number;
  dx: number;
  dy: number;
}

export interface AimTouchState {
  id: number;
  originX: number;
  originY: number;
  currX: number;
  currY: number;
  angle: number;
  engaged: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  bank: number;
  propAngle: number;
  scarfPhase: number;
  skimFlutterTimer: number;
  skimFlutterSide: number;
  // Flat readable Hull & Start-of-Fight Shield
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldFlash: number;
  evadeRingTimer: number;
  invulnTimer: number;
  // Hades/Brotato Barrel-Roll / Boost Dash
  dashTimer: number;
  dashDuration: number;
  dashDirX: number;
  dashDirY: number;
  dashRollSign: 1 | -1;
  dashRecoveryTimer: number;
  dashCharges: number;
  maxDashCharges: number;
  dashCooldownTimer: number;
  dashAfterimageAccum: number;
  slipstreamIcd: number;
  chaffSpeedTimer: number;
  emergencyChuteUsed: boolean;
  // Weapon cadence
  fireTimer: number;
  /** Clock of the guns that take no turns (`CastBlock.alongside`). */
  alongsideTimer: number;
  castBlockCursor: number;
  hitFlash: number;
  recoilTimer: number;
  webSlowed: boolean;
  webSlowMult: number;
  stillnessRatio: number;
  aimTargetX: number;
  aimTargetY: number;
  staticSiphonIcd: number;
  /** Compatibility fields read by preserved ordnance/renderer hooks */
  esDelayTimer: number;
  clockworkBossHits: number;
  siphonThrottleTimer: number;
}

export interface ViewportMetrics {
  viewScale: number;
  viewOffsetX: number;
  viewOffsetY: number;
  dpr: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
  onVictoryReady: (stats: RunStats) => void;
  onBossSpawned?: (payload: { bossKind: EngineActBossKind }) => void;
  onBossPhaseShift?: (payload: { bossKind: EngineActBossKind; phase: 2 | 3 }) => void;
  onBossSpecialChatter?: (payload: {
    bossKind: EngineActBossKind;
    attackId: string;
    castIndex: number;
  }) => void;
  onBossDefeated?: (payload: { bossKind: EngineActBossKind }) => void;
}

export interface AirshipEscortState {
  x: number;
  y: number;
  /** Speed along the route, px/s. Zero while it waits for the player. */
  speed: number;
  /** Which way the route bends first. */
  bend: 1 | -1;
  /** Heading of the hull in radians: 0 is due east. */
  tilt: number;
  propAngle: number;
  hp: number;
  maxHp: number;
  auraRadius: number;
  hitFlash: number;
  /** A hit the guard shield softened. */
  guardFlash: number;
  /** 0..1, eases in while the player flies close. */
  guard: number;
  scrollX: number;
  playerInSlipstream: boolean;
  destroyed: boolean;
  /** It left over the east edge: the event is won. */
  delivered: boolean;
  raiderShotTimer: number;
  /** Until the next ramming raider hurts it. */
  ramTimer: number;
}

export interface StormfrontSlalomWall {
  x: number;
  vx: number;
  width: number;
  gapY: number;
  gapHalfHeight: number;
  telegraphTimer: number;
  maxTelegraphSec: number;
  active: boolean;
  passed: boolean;
  hitIcd: number;
}

export interface StormfrontSlalomState {
  walls: StormfrontSlalomWall[];
  nextWallTimer: number;
  nextDir: -1 | 1;
  gatesCleared: number;
  tailwindTimer: number;
}

export interface RivalAceDuelState {
  enemyId: number | null;
  callsign: string;
  dashTimer: number;
  dashTelegraph: number;
  dashTargetX: number;
  dashTargetY: number;
  dashActiveTimer: number;
  dashVx: number;
  dashVy: number;
  defeated: boolean;
}

export interface SquadFireToken {
  enemyId: number;
  expiresAt: number;
}

export interface EngineWorldState {
  player: PlayerState;
  castPlan: CastPlan | null;
  defenseProfile: FlatDefenseProfile;
  ownedRelicIds: Set<RelicId>;
  bossRelics: BossRelicState;
  /** Second blasts still to come from Twin Mainspring. */
  mineEchoes: MineEcho[];

  // Pre-allocated zero-GC pools
  playerBullets: PlayerBullet[];
  enemyBullets: EnemyBullet[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  fireZones: FireZone[];
  vortexZones: VortexZone[];
  arcBolts: ArcBolt[];
  blastRings: BlastRing[];
  dyingUnits: DyingUnitFx[];
  playerBeams: PlayerBeam[];
  sirenDrops: SirenDrop[];
  activePlayerBulletCount: number;
  activeEnemyBulletCount: number;
  activeMineCount: number;
  spawnsThisFrame: number;
  chaffClearsThisSec: number;
  chaffClearWindowTimer: number;

  // Spatial hash grid for enemies
  enemyGrid: EnemyUnit[][];

  // Active gameplay entities
  enemies: EnemyUnit[];
  lootDrops: LootDrop[];
  clouds: CloudPuff[];

  // Squad fire-token budget (2-3 active regular firers at once)
  squadFireTokens: SquadFireToken[];

  // Roguelike Encounter state
  activePlaneId: StarterPlaneId;
  activeEncounter: CombatEncounterConfig | null;
  biomeRegularKinds: [EnemyKind, EnemyKind, EnemyKind];
  nextEnemyId: number;
  nextLootId: number;
  wave: number;
  totalStageWaves: number;
  waveSpawnQueue: WaveSpawnEntry[];
  waveSpawnTimer: number;
  waveClearDelay: number;
  waveClearGraceSec: number;
  waveBannerText: string | null;
  waveBannerTimer: number;
  bossLootWindowSec: number;
  victoryEmittedForBoss: boolean;
  bossIntroHoldTimer: number;
  /** True while a blocking conversation freezes the fight. */
  dialogueHold: boolean;
  /** Seconds left of the plane's glide in from below the arena. */
  playerEntryTimer: number;
  /** Seconds left of the plane's exit after a won fight. 0 while fighting. */
  victoryExitSec: number;
  /** Where the climb out of the arena began, once it has. */
  victoryExitFromY: number | null;
  /** Boss defeated and waiting for the 1.2s loot/explosion breath before firing defeat talk. */
  pendingDefeatedBossKind: EngineActBossKind | null;
  /** True while combat is held for a blocking boss-defeat conversation before victory fly-out. */
  awaitingDefeatTalk: boolean;
  /** Lowest HP fraction (0..1) reached by the active boss in this encounter. */
  bossLowestHpPct: number;
  enableBossIntroHold: boolean;
  bossIntroSeenIds: Set<string>;

  // Sky Events / Wave Modifiers runtime state
  activeWaveModifier: WaveModifierSpec | null;
  lastWaveModifierId: WaveModifierId | null;
  stageModifierTriggered: boolean;
  holdZone: HoldZoneState | null;
  treasureTracker: TreasureCatTracker | null;
  crackedBaron: CrackedBaronDock | null;
  airshipEscort: AirshipEscortState | null;
  stormfrontSlalom: StormfrontSlalomState | null;
  rivalAceDuel: RivalAceDuelState | null;
  spawnWarnings: SpawnEdgeWarning[];
  spawnSquad: {
    edge: SpawnEdge;
    bearing: number;
    entryX: number;
    entryY: number;
    remaining: number;
  } | null;

  // Arena Hazards (synchronized via HAZARD_REGISTRY)
  flakZones: FlakHazardZone[];
  flakCooldown: number;
  lavaFissures: LavaFissureHazard[];
  runeSeals: RuneSealHazard[];
  webSlowZones: WebSlowHazard[];
  activeHooks: EnemyHookState[];
  bossBeams: BossBeamHazard[];
  sanctuaryZones: SanctuaryZoneHazard[];
  mawLanterns: MawLanternHazard[];
  mawJawRails: MawJawRailHazard[];
  prismTripwires: PrismTripwireHazard[];
  haloMines: HaloMineHazard[];
  prismPylons: PrismPylonHazard[];
  solarSundials: SolarSundialHazard[];
  vaultLockboxes: VaultLockboxHazard[];
  volatileBlasts: VolatileBlastHazard[];
  empSqualls: EmpSquallHazard[];
  empSquallTimer: number;
  twinLinkConduits: TwinLinkConduitHazard[];
  cardDealerLanes: CardDealerLanesHazard[];
  /** Shared 0.6s rest between Rook-pack big attacks (live wire, card wall, dealer lanes). */
  cardTableCooldown: number;
  moonEclipses: MoonEclipseHazard[];
  /** Rest before any cat may raise the next moon. */
  eclipseCooldown: number;
  fencingCuts: FencingCutHazard[];
  processions: ProcessionHazard[];
  /** Rest before any cat may call the next procession. */
  processionCooldown: number;
  heistFlares: HeistFlareHazard[];
  stormEye: StormEyeHazard | null;
  mawVortexes: MawVortexHazard[];
  /** Ascension 6 (`tricks/tricks.ts`): the trick in the air, the wait for the next, and who did the last. */
  trick: TrickState | null;
  trickRest: number;
  lastTrickBy: number;
  sirenBeacons: SirenBeaconHazard[];
  mawEchoPhantom: MawEchoPhantomState | null;
  nextHookId: number;
  swarmTriggerIcd: number;
  swarmPackRemaining: Record<number, number>;
  nextSwarmPackId: number;
  arenaBounds: ArenaBounds;
  crosswindTimer: number;
  crosswindDir: -1 | 0 | 1;
  crosswindStrength: number;
  empJamTimer: number;
  empOverchargeTimer: number;

  // Encounter-local roguelike combat counters
  overchargeCellTimer: number;
  scripCollectedInEncounter: number;
  repairRivetsDroppedInEncounter: number;
  dashesUsed: number;
  volleyCount: number;
  /** Boss bullets asked for so far, for `FlightRules.skipEveryBossShell`. */
  bossShellCount: number;
  /** True while a bounce is throwing its payload, so those shots count as bounced too. */
  firingFromBounce: boolean;
  lastHitBounced: boolean;
  bossFinishedByBounce: boolean;
  /** The run's Safe Return has not been spent yet. */
  safeReturnReady: boolean;
  safeReturnUsed: boolean;
  /** The rules of a flight log, null in a normal fight. */
  flightSky: FlightSky | null;
  firstVolleyFired: boolean;
  delayedMythicCasts: DelayedMythicCast[];

  // Encounter telemetry
  stageElapsedSec: number;
  stageCombatElapsedSec: number;
  stageDamageDealt: number;
  stageBossCombatElapsedSec: number;
  stageBossDamageDealt: number;
  stageDamageByProjectile: Partial<Record<ProjectileArchetype, number>>;
  stageShotsByProjectile: Partial<Record<ProjectileArchetype, number>>;
  stageHitsByProjectile: Partial<Record<ProjectileArchetype, number>>;
  stageDamageByDepth: [number, number, number, number];
  stageDamageByCategory: { direct: number; secondary: number; dotZone: number };
  stageDamageTakenRaw: number;
  stageDamageTakenHull: number;
  stageDamageTakenShield: number;
  stageDamageTakenBySource: Record<string, number>;
  stageLastDamageSource: string | null;
  stageHitsTaken: number;
  stageMinHullPct: number;
  stageWaveEvents: WaveModifierId[];
  stageArmorBreaks: number;
  mobTelegraphStaggerTimer: number;
  doubleBossSpecialStaggerTimer: number;
  activeEnemyUpdateKind: EnemyKind | null;
  activeEnemyUpdateId: number | null;
  nextEnemyBulletSerial: number;
  // Compatibility fields referenced by preserved biome backdrops / hazard / ordnance hooks
  mawSirenTriggered?: boolean;
  awaitingBazaarWaveAdvance?: boolean;
  isFinalMawRun: boolean;
  isEternalLightRun: boolean;
  lightCrown?: number;
  lightSolariusAspect?: number;
  apexCapacitorCritCounter: number;
  apexCapacitorSurgeTimer: number;
  mawCatalystBossDamageMult: number;
  mawCatalystDamageMult: number;
  mawActiveEvent?: string | null;
  mawSonarPulseRadius: number;
  mawDepth?: number;
  modifierClearCrateAwarded?: boolean;
  activeStage?: {
    actNumber: number;
    stageIndex: number;
    areaLevel: number;
    endlessTier?: number;
    endlessDepth?: number;
    mawDepth?: number;
    isEndlessDark?: boolean;
    isEternalLight?: boolean;
  } | null;
  activeBounty?: {
    mutators: readonly string[];
    scaling: { enemyLevel?: number };
    rivalStolenCount?: number;
    contract?: { mutatorId?: string };
    secondaryMutatorId?: string;
  } | null;

  // Visual Settings & Runtime Metrics
  projectileOutlines: boolean;
  showHitboxCore: boolean;
  playerProjectileOpacity: number;
  screenShake: boolean;
  autoAimTargetId: number;
  hitstopTimer: number;
  shakeMagnitude: number;
  score: number;
  kills: number;
  lootCollectedCount: number;
  peakBullets: number;
  overchargeEvents: number;
  bossesDefeated: number;
  fpsSmoothed: number;
  hudEmitAccum: number;
  totalTime: number;
  nextRootShotId: number;
  nextBulletSerial: number;
  nextPincerCastId: number;
  /** `totalTime` at which each recharging link (by its slot) last fired its payload. */
  relayFiredAt: Map<number, number>;
  /** Per-volley per-enemy hit counts for crowded-hit falloff, keyed by `rootShotId`. */
  volleyHitCounts: Map<number, { lastHitAt: number; enemies: Map<number, number> }>;
  /** Keys `${rootShotId}:${pincerCastId}:${enemyId}` for claps already landed at full power. */
  pincerClapHits: Set<string>;
  /** Alternator link card: active swap damage bonus and reset countdown (1.5s). */
  alternatorBonus: number;
  alternatorResetTimer: number;
  /** Clockwork Wingman boss retrofit autonomous drone state. */
  wingmanX: number;
  wingmanY: number;
  wingmanAngle: number;
  wingmanFireTimer: number;
  /** Roll-Dump boss retrofit: timestamps enforcing 0.6s minimum roll and dump cadence. */
  lastRollAt: number;
  lastRollDumpAt: number;
  /** Rare living weapons (Cryo-Spire, The Big One, Queen Wasp). */
  livingWeapons: import('../ordnance/livingWeapons').LivingWeaponsState;
  /** Slow Burn rare modifier: timestamp enforcing max 3 burn-triggered On-Hit casts per second. */
  slowBurnLastAt: number;
  metrics: {
    rootShotsFired: number;
    childVolleysByRootShot: Map<number, number>;
    statusAppsTotal: number;
    enemyShotsFired: number;
    contactHits: number;
    bulletsSlowed: number;
    regularEnemySec: number;
    regularFrozenSec: number;
    hullDamageTaken: number;
    kinematicShotsFired: Record<EnemyBulletKinematic, number>;
    kinematicDowngraded: number;
  };
}
