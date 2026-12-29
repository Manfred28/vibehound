/**
 * Encounter Bootstrapper for Roguelike Combat Nodes (docs/FLIGHT_RULES.md).
 */
import { getFightPlace } from '../biomes';
import {
  clearWorldPools,
  DEFAULT_ARENA_BOUNDS,
  WORLD_W,
} from '../engineState';
import { getRegularKinds } from '../runMap/nodeEncounters';
import type {
  CastPlan,
  CombatEncounterConfig,
  FlatDefenseProfile,
  RelicId,
  StarterPlaneId,
} from '../types';
import { createFlightSky } from './flightSky';
import { resetWorldHazards } from './hazardRegistry';
import { emitHudSnapshot } from './hudSnapshot';
import { PLAYER_START_Y } from './dialogueHold';
import { createBossRelicState } from '../relics/bossRelics';
import type { EngineRuntime } from './runtime';
import { queueWaveForCurrentEncounter } from './waveSpawner';

export interface StartEncounterOptions {
  encounter: CombatEncounterConfig;
  planeId: StarterPlaneId;
  currentHull: number;
  castPlan: CastPlan;
  defenseProfile: FlatDefenseProfile;
  relicIds: readonly RelicId[];
  /** Crew Ledger: one killing blow this run is survived. */
  safeReturn?: boolean;
  /** Unspent Scrip, for the Vault Key. */
  scrip?: number;
}

export function startEncounter(
  rt: EngineRuntime,
  opts: StartEncounterOptions
): void {
  const w = rt.world;
  clearWorldPools(w);
  resetWorldHazards(w);

  w.enemies = [];
  w.lootDrops = [];
  w.spawnWarnings = [];
  w.spawnSquad = null;
  w.activeWaveModifier = null;
  w.holdZone = null;
  w.treasureTracker = null;
  w.crackedBaron = null;
  w.airshipEscort = null;
  w.stormfrontSlalom = null;
  w.rivalAceDuel = null;
  w.stageModifierTriggered = false;
  w.arenaBounds = { ...DEFAULT_ARENA_BOUNDS };
  w.crosswindDir = 0;
  w.crosswindStrength = 0;

  rt.biome = getFightPlace(opts.encounter);
  w.activePlaneId = opts.planeId;
  w.activeEncounter = opts.encounter;
  w.activeStage = {
    actNumber: opts.encounter.act,
    stageIndex: 1,
    areaLevel: opts.encounter.act,
  };
  w.biomeRegularKinds = getRegularKinds(opts.encounter);

  w.castPlan = opts.castPlan;
  w.defenseProfile = opts.defenseProfile;
  w.ownedRelicIds = new Set(opts.relicIds);
  w.bossRelics = createBossRelicState(opts.scrip);

  const p = w.player;
  p.x = WORLD_W * 0.5;
  p.y = PLAYER_START_Y;
  p.vx = 0;
  p.vy = 0;
  p.aimAngle = -Math.PI / 2;
  p.bank = 0;
  p.maxHp = opts.defenseProfile.maxHull;
  p.hp = Math.max(1, Math.min(opts.defenseProfile.maxHull, opts.currentHull));
  p.maxShield = opts.defenseProfile.startShield;
  p.shield = opts.defenseProfile.startShield;
  p.invulnTimer = 0.4;
  p.hitFlash = 0;
  p.shieldFlash = 0;
  p.dashTimer = 0;
  p.dashDuration = opts.defenseProfile.dashDurationSec;
  p.dashRollSign = 1;
  p.dashRecoveryTimer = 0;
  p.maxDashCharges = opts.defenseProfile.dashCharges;
  p.dashCharges = opts.defenseProfile.dashCharges;
  p.dashCooldownTimer = 0;
  p.slipstreamIcd = 0;
  p.chaffSpeedTimer = 0;
  p.emergencyChuteUsed = false;
  p.fireTimer = 0.1;
  p.alongsideTimer = 0.1;
  p.castBlockCursor = 0;
  p.stillnessRatio = 0;

  w.wave = 1;
  w.totalStageWaves = opts.encounter.totalWaves;
  w.waveClearDelay = 0;
  w.bossLootWindowSec = 0;
  w.victoryEmittedForBoss = false;
  w.bossIntroHoldTimer = 0;
  w.dialogueHold = false;
  w.playerEntryTimer = 0;
  w.victoryExitSec = 0;
  w.victoryExitFromY = null;
  w.pendingDefeatedBossKind = null;
  w.awaitingDefeatTalk = false;
  w.bossLowestHpPct = 1;
  w.overchargeCellTimer = 0;
  w.scripCollectedInEncounter = 0;
  w.repairRivetsDroppedInEncounter = 0;
  w.dashesUsed = 0;
  w.volleyCount = 0;
  w.bossShellCount = 0;
  w.lastHitBounced = false;
  w.bossFinishedByBounce = false;
  w.safeReturnReady = opts.safeReturn ?? false;
  w.safeReturnUsed = false;
  w.flightSky = createFlightSky(opts.encounter.flight);
  w.firstVolleyFired = false;

  w.stageElapsedSec = 0;
  w.stageCombatElapsedSec = 0;
  w.stageDamageDealt = 0;
  w.stageBossCombatElapsedSec = 0;
  w.stageBossDamageDealt = 0;
  w.stageDamageByProjectile = {};
  w.stageShotsByProjectile = {};
  w.stageHitsByProjectile = {};
  w.stageDamageByDepth = [0, 0, 0, 0];
  w.stageDamageByCategory = { direct: 0, secondary: 0, dotZone: 0 };
  w.stageDamageTakenRaw = 0;
  w.stageDamageTakenHull = 0;
  w.stageDamageTakenShield = 0;
  w.stageDamageTakenBySource = {};
  w.stageLastDamageSource = null;
  w.stageHitsTaken = 0;
  w.stageMinHullPct = 100;
  w.stageWaveEvents = [];
  w.stageArmorBreaks = 0;
  w.mobTelegraphStaggerTimer = 0;
  w.doubleBossSpecialStaggerTimer = 0;
  w.activeEnemyUpdateKind = null;
  w.hitstopTimer = 0;
  w.shakeMagnitude = 0;
  w.lootCollectedCount = 0;
  w.peakBullets = 0;
  w.overchargeEvents = 0;
  w.kills = 0;
  w.score = 0;
  w.bossesDefeated = 0;

  rt.running = true;
  rt.paused = false;

  queueWaveForCurrentEncounter(rt);
  emitHudSnapshot(rt);
}
