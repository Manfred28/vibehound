import { soundEngine } from './audio';
import { getEnemyLevel, getScaledEnemyAttack } from './enemies/scaling';
import { getAceMinibossProfile } from './engine/aceMiniboss';
import { TREASURE_CAT_SPEED } from './enemyRegistry';
import {
  CROSSWIND_MAX_STRENGTH,
  CROSSWIND_TURN_SEC,
  type AirshipEscortState,
  distToPlayerHitbox,
  EnemyKind,
  EngineWorldState,
  SpawnEdge,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
  WaveSpawnEntry,
  WORLD_H,
  WORLD_W,
} from './engineState';
import type { ScenarioId } from './moduleRoles';
import { drawAirshipRoute, drawPostalAirship } from './rendering/postalAirshipRenderer';
import { drawStormWall } from './rendering/stormGateRenderer';
import { WaveModifierHudInfo, WaveModifierId } from './types';

export interface WaveModifierSpec {
  id: WaveModifierId;
  name: string;
  shortRule: string;
  bannerSubtitle: string;
  lootSummary: string;
  /** Encounter-axis threat tags asked by this wave modifier (ORDNANCE_EXPANSION_PLAN §2.4). */
  threatTags: readonly ScenarioId[];
  /** Multiplier applied to regular/elite enemy physical drop chance during this wave. */
  dropChanceMult: number;
  /** 0..1 rarity luck boost shifting Standard rolls upward into Brass/Ace. */
  rarityLuckBoost: number;
  /** Whether clearing the wave/objective drops guaranteed bonus cache(s). */
  guaranteedClearCrate: boolean;
  /** Number of bonus cache crates dropped on wave/objective clear (when guaranteedClearCrate is true). */
  bonusCrateCount: number;
  /** Minimum guaranteed rarity for the bonus clear cache(s). */
  clearCrateMinRarity: 'brass' | 'ace';
  /** Multiplier applied to wave enemy count (1.0 = baseline). */
  enemyCountMult: number;
  /** Multiplier applied to spawn delay (<1.0 = brisker cadence). */
  spawnDelayMult: number;
  accentHex: string;
}

export const WAVE_MODIFIERS: Record<WaveModifierId, WaveModifierSpec> = {
  hold_the_line: {
    id: 'hold_the_line',
    name: 'Hold the Line',
    shortRule: 'Stay inside the ring to lock each wave relay',
    bannerSubtitle: 'Hold each shifting ring across 5 waves. Every wave is bigger than the last',
    lootSummary: '+25% Drops · Relay Scrip · Ace Cache',
    threatTags: ['ring_360', 'divers'],
    dropChanceMult: 1.25,
    rarityLuckBoost: 0.75,
    guaranteedClearCrate: true,
    bonusCrateCount: 1,
    clearCrateMinRarity: 'ace',
    enemyCountMult: 1.0,
    spawnDelayMult: 0.88,
    accentHex: '#34D399',
  },
  treasure_cat: {
    id: 'treasure_cat',
    name: 'Gilded Baron',
    shortRule: 'Shoot down the Gilded Baron to earn Scrip and open his Bazaar',
    bannerSubtitle: 'Shoot down the Gilded Baron and his guards to open his Bazaar',
    lootSummary: 'Scrip Purse · Bazaar',
    threatTags: ['boss', 'boss_adds'],
    dropChanceMult: 1.15,
    rarityLuckBoost: 0.68,
    guaranteedClearCrate: false,
    bonusCrateCount: 0,
    clearCrateMinRarity: 'ace',
    enemyCountMult: 1.12,
    spawnDelayMult: 0.92,
    accentHex: '#F5B041',
  },
  swarm: {
    id: 'swarm',
    name: 'Pincer Swarm',
    shortRule: 'Cats come from both sides at once',
    bannerSubtitle: 'Cats are coming from both sides',
    lootSummary: '+30% Drops · High Luck · Brass+ Cache',
    threatTags: ['ring_360', 'pack_front'],
    dropChanceMult: 1.3,
    rarityLuckBoost: 0.74,
    guaranteedClearCrate: true,
    bonusCrateCount: 1,
    clearCrateMinRarity: 'brass',
    enemyCountMult: 1.55,
    spawnDelayMult: 0.76,
    accentHex: '#FB7185',
  },
  ace_squadron: {
    id: 'ace_squadron',
    name: 'Ace Squadron',
    shortRule: 'Several Elite aces at once',
    bannerSubtitle: 'The best pilots the cats have',
    lootSummary: 'Extra Elites · +15% Drops · High Luck · Ace Cache',
    threatTags: ['armored', 'pack_front'],
    dropChanceMult: 1.15,
    rarityLuckBoost: 0.72,
    guaranteedClearCrate: true,
    bonusCrateCount: 1,
    clearCrateMinRarity: 'ace',
    enemyCountMult: 0.95,
    spawnDelayMult: 0.95,
    accentHex: '#F59E0B',
  },
  flak_barrage: {
    id: 'flak_barrage',
    name: 'Flak Barrage',
    shortRule: 'Dodge the explosions',
    bannerSubtitle: 'Big guns are firing up at you from below',
    lootSummary: '+35% Drops · Max Luck · Ace Cache',
    threatTags: ['bullet_hell'],
    dropChanceMult: 1.35,
    rarityLuckBoost: 0.85,
    guaranteedClearCrate: true,
    bonusCrateCount: 1,
    clearCrateMinRarity: 'ace',
    enemyCountMult: 1.15,
    spawnDelayMult: 0.92,
    accentHex: '#F97316',
  },
  high_altitude_crosswind: {
    id: 'high_altitude_crosswind',
    name: 'High-Altitude Crosswind',
    shortRule: 'Strong gusts push you sideways. Roll to fight them',
    bannerSubtitle: 'Strong winds are blowing across the sky',
    lootSummary: 'Field Tune-Up Reward',
    threatTags: ['bullet_hell', 'ring_360'],
    dropChanceMult: 1.2,
    rarityLuckBoost: 0.5,
    guaranteedClearCrate: false,
    bonusCrateCount: 0,
    clearCrateMinRarity: 'brass',
    enemyCountMult: 1.0,
    spawnDelayMult: 0.96,
    accentHex: '#7DD3FC',
  },
  airship_escort: {
    id: 'airship_escort',
    name: 'Airship Escort',
    shortRule: 'Fly close to move the postal airship. It takes far less damage while you do',
    bannerSubtitle: 'Stay close to the postal airship and see it off the east edge',
    lootSummary: 'Field Tune-Up (if the airship gets away)',
    threatTags: ['pack_front', 'divers'],
    dropChanceMult: 1.2,
    rarityLuckBoost: 0.55,
    guaranteedClearCrate: false,
    bonusCrateCount: 0,
    clearCrateMinRarity: 'brass',
    enemyCountMult: 1.0,
    spawnDelayMult: 0.94,
    accentHex: '#FBBF24',
  },
  stormfront_slalom: {
    id: 'stormfront_slalom',
    name: 'Stormfront Slalom',
    shortRule: 'Fly through the amber gates for speed, a fresh Roll and Scrip',
    bannerSubtitle: 'Walls of storm are rolling in. Fly through the amber gates',
    lootSummary: 'Bonus Scrip · Field Tune-Up Reward',
    threatTags: ['bullet_hell', 'ring_360'],
    dropChanceMult: 1.2,
    rarityLuckBoost: 0.55,
    guaranteedClearCrate: false,
    bonusCrateCount: 0,
    clearCrateMinRarity: 'brass',
    enemyCountMult: 1.0,
    spawnDelayMult: 0.96,
    accentHex: '#38BDF8',
  },
  rival_ace_duel: {
    id: 'rival_ace_duel',
    name: 'Rival Ace Duel',
    shortRule: 'One against one. The golden line shows where the ace will dive',
    bannerSubtitle: 'A notorious feline ace challenges you to single combat',
    lootSummary: 'Field Tune-Up Reward',
    threatTags: ['boss', 'divers'],
    dropChanceMult: 1.25,
    rarityLuckBoost: 0.65,
    guaranteedClearCrate: false,
    bonusCrateCount: 0,
    clearCrateMinRarity: 'ace',
    enemyCountMult: 1.0,
    spawnDelayMult: 1.0,
    accentHex: '#F472B6',
  },
};

export const ALL_WAVE_MODIFIER_IDS: WaveModifierId[] = [
  'hold_the_line',
  'treasure_cat',
  'swarm',
  'ace_squadron',
  'flak_barrage',
  'high_altitude_crosswind',
  'airship_escort',
  'stormfront_slalom',
  'rival_ace_duel',
];

/**
 * Progressive Wave Event unlocks by Campaign Act:
 *  - Act 1: Disabled (clean core combat & Miniboss/Boss pacing)
 *  - Acts 2+ & Endless Dark: Gilded Baron exclusive (Swarm, Flak Barrage & Ace Squadron now live as full-stage Bounty mutators!)
 */
export function getUnlockedWaveModifierIdsForAct(actNumber: number): WaveModifierId[] {
  const act = Math.max(1, Math.floor(actNumber));
  if (act <= 1) return [];
  return ['treasure_cat'];
}

export function getNewWaveModifierNamesForAct(actNumber: number): string[] {
  const act = Math.max(1, Math.floor(actNumber));
  if (act <= 1) return [];
  const prev = new Set(getUnlockedWaveModifierIdsForAct(act - 1));
  return getUnlockedWaveModifierIdsForAct(act)
    .filter((id) => !prev.has(id))
    .map((id) => WAVE_MODIFIERS[id].name);
}

export const WAVE_MODIFIER_TRIGGER_CHANCE = 0.24;

export interface BaronRollContext {
  stageIndex: 1 | 2 | 3 | 4;
  seenInAct: boolean;
  dryStagesInAct: number;
  stageAlreadyCleared?: boolean;
}

/**
 * Selects a high-reward Wave Event for eligible non-finale waves in Act 2+.
 * - Act 1: always null (events disabled).
 * - Miniboss/Boss finale waves: always null.
 * - Strict cap: at most ONE Wave Event per stage (`stageModifierAlreadyTriggered` guard).
 * - When `baronContext` is provided, the stage has not yet been cleared, and the Gilded Baron
 *   has not yet appeared in this Act, escalates Baron encounter odds cleanly across stages
 *   X-1 (~15%) -> X-2 (~39%) -> X-3 (~90%+). Already-cleared stages use base chance only.
 */
export function rollWaveModifier(
  waveNum: number,
  lastModifierId: WaveModifierId | null,
  _campaignModCount: number,
  totalWaves = 4,
  actNumber = 1,
  stageModifierAlreadyTriggered = false,
  baronContext?: BaronRollContext
): WaveModifierSpec | null {
  if (actNumber <= 1) return null;
  if (stageModifierAlreadyTriggered) return null;
  if (waveNum >= totalWaves) return null;

  const unlocked = getUnlockedWaveModifierIdsForAct(actNumber);
  if (unlocked.length === 0) return null;

  if (baronContext && unlocked.includes('treasure_cat')) {
    if (!baronContext.seenInAct && !baronContext.stageAlreadyCleared) {
      const baseWaveChance =
        baronContext.stageIndex === 1
          ? 0.08
          : baronContext.stageIndex === 2
            ? 0.22
            : baronContext.stageIndex === 3
              ? 0.54
              : 0.56;
      const pityBump = Math.min(0.18, Math.max(0, baronContext.dryStagesInAct) * 0.06);
      const baronChance = Math.min(0.85, baseWaveChance + pityBump);
      if (Math.random() < baronChance) {
        return WAVE_MODIFIERS.treasure_cat;
      }

      // Fall through to non-Baron Sky Events at standard cadence
      const otherEvents = unlocked.filter((id) => id !== 'treasure_cat');
      if (otherEvents.length === 0 || Math.random() >= WAVE_MODIFIER_TRIGGER_CHANCE) {
        return null;
      }
      const nonRepeating = otherEvents.filter((id) => id !== lastModifierId);
      const candidates = nonRepeating.length > 0 ? nonRepeating : otherEvents;
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      return WAVE_MODIFIERS[picked];
    }

    // Already saw Baron in this Act: keep ~15% repeat chance across stages
    if (unlocked.length === 1) {
      return Math.random() < 0.08 ? WAVE_MODIFIERS.treasure_cat : null;
    }
    if (Math.random() >= WAVE_MODIFIER_TRIGGER_CHANCE) {
      return null;
    }
    const nonRepeating = unlocked.filter((id) => id !== lastModifierId);
    const candidates = nonRepeating.length > 0 ? nonRepeating : unlocked;
    const weighted = candidates.map((id) => ({
      id,
      weight: id === 'treasure_cat' ? 0.35 : 1.0,
    }));
    const totalWeight = weighted.reduce((sum, entry) => sum + entry.weight, 0);
    let r = Math.random() * totalWeight;
    for (const entry of weighted) {
      r -= entry.weight;
      if (r <= 0) return WAVE_MODIFIERS[entry.id];
    }
    return WAVE_MODIFIERS[weighted[weighted.length - 1].id];
  }

  if (Math.random() >= WAVE_MODIFIER_TRIGGER_CHANCE) {
    return null;
  }

  const nonRepeating = unlocked.filter((id) => id !== lastModifierId);
  const candidates = nonRepeating.length > 0 ? nonRepeating : unlocked;
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  return WAVE_MODIFIERS[picked];
}

export interface WaveModifierContext {
  world: EngineWorldState;
  spawnEnemy: (
    kind: EnemyKind,
    isElite?: boolean,
    edge?: SpawnEdge,
    forcedPos?: { x: number; y: number },
    isMiniboss?: boolean,
    minibossName?: string
  ) => void;
  spawnModifierBonusCrate: (x: number, y: number, label?: string) => void;
  damagePlayer: (
    rawDamage: number,
    enemyAccuracy: number,
    isHeavy: boolean,
    isBoss: boolean,
    source?: string
  ) => void;
}

/**
 * Self-contained Sky Event / Wave Modifier lifecycle handler.
 * Adding a new Sky Event requires only registering its metadata in WAVE_MODIFIERS
 * and adding one handler entry to WAVE_MODIFIER_HANDLERS.
 */
export interface WaveModifierHandler {
  spec: WaveModifierSpec;
  alertTone: 'event' | 'treasure' | 'swarm';
  /**
   * Initializes modifier-specific runtime state at wave start.
   * Return true if the handler fully populated `world.waveSpawnQueue` (e.g., Hold the Line);
   * return false to use the standard scaled wave queue.
   */
  setupWave: (ctx: WaveModifierContext, waveNum: number) => boolean;
  /** Optional hook invoked when a multi-wave encounter advances to wave 2+. */
  onWaveStart?: (ctx: WaveModifierContext, waveNum: number) => void;
  /** Optional custom elite index selection for standard scaled queues. */
  selectEliteIndices?: (waveNum: number, scaledCount: number) => Set<number>;
  /** Optional spawn edge picker for standard scaled queues. */
  pickSpawnEdge?: () => SpawnEdge;
  /**
   * Optional intercept when popping a queued spawn entry.
   * Return true if the handler deferred/replaced the spawn (e.g., Swarm edge telegraph).
   */
  onQueuePop?: (ctx: WaveModifierContext, entry: WaveSpawnEntry) => boolean;
  /** Per-frame update for modifier hazards, beacons, or delayed spawns. */
  update: (ctx: WaveModifierContext, dt: number) => void;
  /** Whether the modifier still has an unresolved objective/telegraph blocking wave clear. */
  isBlockingWaveClear: (world: EngineWorldState) => boolean;
  /** Optional check to dismiss the HUD card immediately once the modifier objective resolves. */
  shouldHideHud?: (world: EngineWorldState) => boolean;
  /** Builds the live HUD badge/progress snapshot for HudOverlay. */
  getHudInfo: (world: EngineWorldState) => WaveModifierHudInfo;
  /** Renders modifier ground/sky-plane telegraphs strictly beneath enemies & bullets. */
  renderUnderLayer?: (world: EngineWorldState, ctx: CanvasRenderingContext2D) => void;
}

function pickNextHoldZoneSpot(
  world: EngineWorldState,
  prevX: number,
  prevY: number,
  radius: number
): { x: number; y: number } {
  const ab = world.arenaBounds;
  const margin = Math.min(radius + 34, 215);
  const minX = Math.min((ab.minX + ab.maxX) * 0.5, ab.minX + margin);
  const maxX = Math.max((ab.minX + ab.maxX) * 0.5, ab.maxX - margin);
  const minY = Math.min((ab.minY + ab.maxY) * 0.5, ab.minY + margin);
  const maxY = Math.max((ab.minY + ab.maxY) * 0.5, ab.maxY - margin);

  let bestX = (minX + maxX) * 0.5;
  let bestY = (minY + maxY) * 0.5;
  let bestDist = -1;

  for (let i = 0; i < 16; i += 1) {
    const cx = minX + Math.random() * Math.max(1, maxX - minX);
    const cy = minY + Math.random() * Math.max(1, maxY - minY);
    const d = Math.hypot(cx - prevX, cy - prevY);
    if (d >= 260) {
      return { x: cx, y: cy };
    }
    if (d > bestDist) {
      bestDist = d;
      bestX = cx;
      bestY = cy;
    }
  }
  return { x: bestX, y: bestY };
}

const holdTheLineHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.hold_the_line,
  alertTone: 'event',

  setupWave({ world }) {
    // Contested Airspace Beacon near arena center; shifts to a fresh pocket each wave across all 5 waves
    const totalRelays = Math.max(1, world.totalStageWaves || 1);
    const startX = WORLD_W * 0.5 + (Math.random() - 0.5) * 160;
    const startY = WORLD_H * 0.5 + (Math.random() - 0.5) * 60;
    world.holdZone = {
      x: startX,
      y: startY,
      targetX: startX,
      targetY: startY,
      radius: 186,
      progress: 0,
      isPlayerInside: false,
      completed: false,
      lockedWave: 0,
      totalRelays,
      intensityTier: 1,
      reinforceTimer: 3.0,
      eliteSpawnedForTier2: false,
      tier3ElitesSpawned: 0,
    };
    // Let the encounter's standard escalating wave roster (plus Ascension strays) populate each wave
    return false;
  },

  onWaveStart({ world }, waveNum) {
    const hz = world.holdZone;
    if (!hz || hz.completed) return;

    const totalRelays = Math.max(hz.totalRelays ?? 1, world.totalStageWaves || 1, waveNum);
    hz.totalRelays = totalRelays;
    const nextSpot = pickNextHoldZoneSpot(world, hz.x, hz.y, hz.radius);
    hz.targetX = nextSpot.x;
    hz.targetY = nextSpot.y;
    hz.reinforceTimer = 2.6;
    hz.intensityTier = waveNum >= 4 ? 3 : waveNum >= 2 ? 2 : 1;

    spawnFloatingText(
      world,
      nextSpot.x,
      nextSpot.y - 24,
      `RELAY ${waveNum}/${totalRelays} SIGNAL SHIFTED`,
      '#F5B041',
      1.15
    );
  },

  update(ctx, dt) {
    const { world } = ctx;
    const hz = world.holdZone;
    if (!hz) return;

    // Smoothly glide beacon toward the current wave's target pocket
    const tx = hz.targetX ?? hz.x;
    const ty = hz.targetY ?? hz.y;
    const moveDx = tx - hz.x;
    const moveDy = ty - hz.y;
    const moveDist = Math.hypot(moveDx, moveDy);
    if (moveDist > 1) {
      const step = Math.min(moveDist, 280 * dt);
      hz.x += (moveDx / moveDist) * step;
      hz.y += (moveDy / moveDist) * step;
    } else {
      hz.x = tx;
      hz.y = ty;
    }

    const dx = world.player.x - hz.x;
    const dy = world.player.y - hz.y;
    hz.isPlayerInside = dx * dx + dy * dy <= hz.radius * hz.radius;

    const totalRelays = Math.max(1, hz.totalRelays ?? world.totalStageWaves ?? 1);
    const currentWave = Math.min(totalRelays, Math.max(1, world.wave || 1));
    const waveTarget = Math.min(1, currentWave / totalRelays);
    const waveAlreadyLocked = (hz.lockedWave ?? 0) >= currentWave;

    if (!hz.completed && !waveAlreadyLocked) {
      if (hz.isPlayerInside) {
        // Multi-wave Hold the Line locks 1 relay per wave (~4.5s/wave, faster when sky is clear)
        const secPerRelay = totalRelays > 1 ? 4.5 : 11.5;
        const skyEmpty =
          world.enemies.length === 0 &&
          world.waveSpawnQueue.length === 0 &&
          world.spawnWarnings.length === 0;
        const emptyBoost = totalRelays > 1 && skyEmpty ? 1.65 : 1;
        hz.progress = Math.min(
          waveTarget,
          hz.progress + (dt / (secPerRelay * totalRelays)) * emptyBoost
        );
      }

      const nextTier: 1 | 2 | 3 =
        hz.progress >= 0.67 ? 3 : hz.progress >= 0.34 ? 2 : 1;
      if (nextTier !== hz.intensityTier) {
        hz.intensityTier = nextTier;
        world.shakeMagnitude = Math.max(world.shakeMagnitude, nextTier === 3 ? 5 : 3);
        spawnFloatingText(
          world,
          hz.x,
          hz.y - hz.radius - 14,
          nextTier === 3 ? 'FINAL PUSH — HOLD STEADY!' : `INTENSITY TIER ${nextTier}`,
          nextTier === 3 ? '#FB3640' : '#F5B041',
          1.2
        );
      }

      // Non-bloating trickle reinforcements: in multi-wave mode only sends 1 cat if sky empties before lock
      hz.reinforceTimer -= dt;
      const activeTotal =
        world.enemies.length + world.waveSpawnQueue.length + world.spawnWarnings.length;
      const maxActive = totalRelays > 1 ? 1 : 4 + hz.intensityTier;
      if (hz.reinforceTimer <= 0) {
        if (activeTotal < maxActive) {
          const burst = totalRelays > 1 ? 1 : hz.intensityTier === 1 ? 1 : 2;
          const room = Math.max(1, maxActive - activeTotal);
          const count = Math.min(burst, room);
          const [lightKind, heavyKind, sniperKind] = world.biomeRegularKinds;
          const activeElites = world.enemies.filter((u) => u.isElite).length;
          let elitesAddedThisBurst = 0;

          for (let b = 0; b < count; b += 1) {
            const r = Math.random();
            let kind: EnemyKind = lightKind;
            const sniperThresh = hz.intensityTier === 3 ? 0.8 : hz.intensityTier === 2 ? 0.84 : 0.9;
            const bomberThresh = hz.intensityTier === 3 ? 0.52 : hz.intensityTier === 2 ? 0.58 : 0.68;
            if (r > sniperThresh) kind = sniperKind;
            else if (r > bomberThresh) kind = heavyKind;

            let spawnElite = false;
            if (totalRelays === 1 && activeElites + elitesAddedThisBurst < 1) {
              if (hz.intensityTier === 2 && !hz.eliteSpawnedForTier2) {
                spawnElite = true;
                hz.eliteSpawnedForTier2 = true;
                elitesAddedThisBurst += 1;
              } else if (hz.intensityTier === 3 && hz.tier3ElitesSpawned < 1) {
                spawnElite = true;
                hz.tier3ElitesSpawned += 1;
                elitesAddedThisBurst += 1;
              }
            }

            world.waveSpawnQueue.push({ kind, delay: 0.12, isElite: spawnElite });
          }
        }
        hz.reinforceTimer =
          totalRelays > 1
            ? 3.2
            : hz.intensityTier === 1
              ? 2.85
              : hz.intensityTier === 2
                ? 2.35
                : 1.95;
      }

      if (hz.progress >= waveTarget - 0.0005) {
        hz.progress = waveTarget;
        hz.lockedWave = currentWave;

        if (currentWave >= totalRelays) {
          hz.progress = 1;
          hz.completed = true;
          world.waveSpawnQueue = [];
          world.waveBannerText = null;
          world.waveBannerTimer = 0;
          spawnBlastRing(world, hz.x, hz.y, hz.radius * 1.2, '#34D399', true);
          soundEngine.playBeaconSecured();
          world.modifierClearCrateAwarded = true;
          if (world.activeBounty) {
            spawnFloatingText(
              world,
              hz.x,
              hz.y - 18,
              'LINE HELD — CLEAR HOSTILES!',
              '#34D399',
              1.4
            );
          } else {
            ctx.spawnModifierBonusCrate(hz.x, hz.y, 'LINE HELD — CACHE DROPPED!');
          }
          world.waveClearGraceSec = Math.max(world.waveClearGraceSec, 3.2);
        } else {
          world.scripCollectedInEncounter += 5;
          spawnBlastRing(world, hz.x, hz.y, hz.radius * 0.95, '#34D399', true);
          soundEngine.playBeaconSecured();
          spawnFloatingText(
            world,
            hz.x,
            hz.y - 18,
            `RELAY ${currentWave}/${totalRelays} LOCKED · +5 SCRIP`,
            '#34D399',
            1.25
          );
        }
      }
    }
  },

  isBlockingWaveClear(world) {
    const hz = world.holdZone;
    if (!hz || hz.completed) return false;
    return (hz.lockedWave ?? 0) < Math.max(1, world.wave || 1);
  },

  shouldHideHud(world) {
    return Boolean(world.holdZone?.completed);
  },

  getHudInfo(world) {
    const mod = this.spec;
    const hz = world.holdZone;
    const lootSummary = world.activeBounty ? 'Bounty Strongbox' : mod.lootSummary;
    if (!hz) {
      return {
        id: mod.id,
        name: mod.name,
        shortRule: mod.shortRule,
        lootSummary,
        accentHex: mod.accentHex,
      };
    }
    const totalRelays = Math.max(1, hz.totalRelays ?? world.totalStageWaves ?? 1);
    const currentWave = Math.min(totalRelays, Math.max(1, world.wave || 1));
    const waveLocked = (hz.lockedWave ?? 0) >= currentWave;
    const relayPrefix = totalRelays > 1 ? `RELAY ${currentWave}/${totalRelays} · ` : '';

    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary,
      accentHex: mod.accentHex,
      progress: hz.progress,
      statusLabel: hz.completed
        ? 'BEACON SECURED'
        : waveLocked
          ? `${relayPrefix}CLEAR SQUADRON`
          : hz.isPlayerInside
            ? `${relayPrefix}HOLDING`
            : `${relayPrefix}ENTER BEACON`,
      intensityTier: hz.intensityTier,
    };
  },

  renderUnderLayer(world, ctx) {
    const hz = world.holdZone;
    if (!hz) return;

    const totalRelays = Math.max(1, hz.totalRelays ?? world.totalStageWaves ?? 1);
    const currentWave = Math.min(totalRelays, Math.max(1, world.wave || 1));
    const waveLocked = (hz.lockedWave ?? 0) >= currentWave;
    const holding = hz.isPlayerInside || hz.completed || waveLocked;
    const activeColor = holding ? '#34D399' : '#F59E0B';

    // Relocation tether + destination reticle while the beacon glides to a new wave pocket
    const tx = hz.targetX ?? hz.x;
    const ty = hz.targetY ?? hz.y;
    if (Math.hypot(tx - hz.x, ty - hz.y) > 8) {
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.42)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(245, 176, 65, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(tx, ty, hz.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(hz.x, hz.y);

    // Subtle tinted floor wash inside the astrolabe pocket
    const wash = ctx.createRadialGradient(0, 0, 12, 0, 0, hz.radius);
    wash.addColorStop(
      0,
      holding ? 'rgba(52, 211, 153, 0.16)' : 'rgba(245, 158, 11, 0.09)'
    );
    wash.addColorStop(0.7, holding ? 'rgba(16, 185, 129, 0.06)' : 'rgba(212, 160, 72, 0.04)');
    wash.addColorStop(1, 'rgba(13, 21, 38, 0.01)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
    ctx.fill();

    // Expanding emerald sonar capture pulse while actively charging the current wave relay
    if (hz.isPlayerInside && !hz.completed && !waveLocked) {
      const wavePhase = (world.totalTime * 0.95) % 1;
      const pulseR = 16 + wavePhase * (hz.radius - 18);
      ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - wavePhase) * 0.42})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer antique brass bezel ring + thin dark rim for contrast
    ctx.strokeStyle = 'rgba(11, 17, 30, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, hz.radius + 1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = holding
      ? 'rgba(52, 211, 153, 0.68)'
      : 'rgba(212, 160, 72, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash(holding ? [] : [12, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner counter-rotating astrolabe degree ring
    ctx.save();
    ctx.rotate(-world.totalTime * (hz.isPlayerInside && !waveLocked ? 0.32 : 0.09));
    ctx.strokeStyle = holding
      ? 'rgba(110, 231, 183, 0.24)'
      : 'rgba(212, 160, 72, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, hz.radius - 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Subtle track showing this wave's relay target wedge
    if (totalRelays > 1 && !hz.completed) {
      const segStart = -Math.PI / 2 + Math.PI * 2 * ((currentWave - 1) / totalRelays);
      const segEnd = -Math.PI / 2 + Math.PI * 2 * (currentWave / totalRelays);
      ctx.strokeStyle = waveLocked
        ? 'rgba(52, 211, 153, 0.25)'
        : 'rgba(245, 176, 65, 0.32)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius - 6, segStart, segEnd);
      ctx.stroke();
    }

    // Radial progress arc (top 12 o'clock clockwise) with crisp end-bead
    if (hz.progress > 0) {
      const endAngle = -Math.PI / 2 + Math.PI * 2 * Math.min(1, hz.progress);
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius - 6, -Math.PI / 2, endAngle);
      ctx.stroke();

      ctx.fillStyle = '#ECFDF5';
      ctx.beginPath();
      ctx.arc(
        Math.cos(endAngle) * (hz.radius - 6),
        Math.sin(endAngle) * (hz.radius - 6),
        3.2,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Crisp brass relay divider notches around the progress ring (5 segments for 5 waves)
    if (totalRelays > 1) {
      for (let seg = 0; seg < totalRelays; seg += 1) {
        const a = -Math.PI / 2 + (seg / totalRelays) * Math.PI * 2;
        ctx.strokeStyle = 'rgba(11, 17, 30, 0.85)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (hz.radius - 12), Math.sin(a) * (hz.radius - 12));
        ctx.lineTo(Math.cos(a) * (hz.radius + 1), Math.sin(a) * (hz.radius + 1));
        ctx.stroke();

        ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (hz.radius - 11), Math.sin(a) * (hz.radius - 11));
        ctx.lineTo(Math.cos(a) * (hz.radius), Math.sin(a) * (hz.radius));
        ctx.stroke();
      }
    }

    // Clockwise rotating 16-tick brass aviation vernier scale & 4 cardinal diamonds
    ctx.save();
    ctx.rotate(world.totalTime * (hz.isPlayerInside && !waveLocked ? 0.55 : 0.14));
    for (let t = 0; t < 16; t += 1) {
      const a = (t / 16) * Math.PI * 2;
      const isCardinal = t % 4 === 0;
      const innerR = hz.radius - (isCardinal ? 25 : 21);
      const outerR = hz.radius - 13;
      ctx.strokeStyle = isCardinal
        ? 'rgba(253, 224, 71, 0.58)'
        : 'rgba(212, 160, 72, 0.34)';
      ctx.lineWidth = isCardinal ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
      ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
      ctx.stroke();

      if (isCardinal) {
        const px = Math.cos(a) * (hz.radius + 5);
        const py = Math.sin(a) * (hz.radius + 5);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a);
        ctx.fillStyle = holding ? '#34D399' : '#D4A048';
        ctx.beginPath();
        ctx.moveTo(4.5, 0);
        ctx.lineTo(0, 3);
        ctx.lineTo(-3.5, 0);
        ctx.lineTo(0, -3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();

    // Subtle brass center beacon anchor
    ctx.strokeStyle = holding
      ? 'rgba(52, 211, 153, 0.36)'
      : 'rgba(212, 160, 72, 0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.moveTo(-17, 0);
    ctx.lineTo(-7, 0);
    ctx.moveTo(7, 0);
    ctx.lineTo(17, 0);
    ctx.moveTo(0, -17);
    ctx.lineTo(0, -7);
    ctx.moveTo(0, 7);
    ctx.lineTo(0, 17);
    ctx.stroke();

    // Non-color-only zone status brass-rimmed nameplate at bottom of compass ring
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pct = Math.round(hz.progress * 100);
    const relayTag = totalRelays > 1 ? `RELAY ${currentWave}/${totalRelays} · ` : '';
    const statusText = hz.completed
      ? 'BEACON SECURED · 100%'
      : waveLocked
        ? `${relayTag}LOCKED · CLEAR WAVE`
        : hz.isPlayerInside
          ? `${relayTag}HOLDING · ${pct}%`
          : `${relayTag}ENTER BEACON · ${pct}%`;
    const labelW = ctx.measureText(statusText).width + 16;
    const labelY = hz.radius - 19;
    ctx.fillStyle = 'rgba(11, 17, 30, 0.84)';
    ctx.strokeStyle = holding
      ? 'rgba(52, 211, 153, 0.55)'
      : 'rgba(212, 160, 72, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-labelW / 2, labelY - 9.5, labelW, 19, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = activeColor;
    ctx.fillText(statusText, 0, labelY + 0.5);

    ctx.restore();
  },
};

const treasureCatModifierHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.treasure_cat,
  alertTone: 'treasure',

  setupWave({ world }) {
    world.treasureTracker = {
      spawned: false,
      spawnDelay: 2.1,
      dir: Math.random() < 0.5 ? 1 : -1,
      status: 'incoming',
    };
    return false;
  },

  update(ctx, dt) {
    const { world } = ctx;
    if (world.treasureTracker && !world.treasureTracker.spawned) {
      world.treasureTracker.spawnDelay -= dt;
      if (world.treasureTracker.spawnDelay <= 0) {
        world.treasureTracker.spawned = true;
        world.treasureTracker.status = 'active';
        ctx.spawnEnemy('treasure_cat', false, 'top');

        // Spawn 1 Elite bodyguard in Acts 2–4 (2 in Act 5+) so catch-up builds can focus fire on the barge
        const escortCount = (world.activeStage?.actNumber ?? 1) >= 5 ? 2 : 1;
        const dir = world.treasureTracker.dir;
        const entryEdge: SpawnEdge = dir > 0 ? 'left' : 'right';
        const escortPool: EnemyKind[] = [...world.biomeRegularKinds];

        for (let g = 0; g < escortCount; g += 1) {
          const kind = escortPool[Math.floor(Math.random() * escortPool.length)];
          const fx = dir > 0 ? -36 - g * 24 : WORLD_W + 36 + g * 24;
          const fy = 134 + g * 76 + (Math.random() - 0.5) * 24;
          ctx.spawnEnemy(kind, true, entryEdge, { x: fx, y: fy });
        }

        soundEngine.playWaveModifierAlert('treasure');
        spawnFloatingText(
          world,
          WORLD_W * 0.5,
          122,
          dir > 0
            ? `GILDED BARON + ${escortCount} ELITE ESCORT →`
            : `← GILDED BARON + ${escortCount} ELITE ESCORT`,
          '#FDE047',
          1.22
        );
      }
    }
  },

  isBlockingWaveClear(world) {
    return Boolean(world.treasureTracker && !world.treasureTracker.spawned);
  },

  shouldHideHud(world) {
    const st = world.treasureTracker?.status;
    return st === 'defeated' || st === 'escaped';
  },

  getHudInfo(world) {
    const mod = this.spec;
    const tracker = world.treasureTracker;
    if (!tracker) {
      return {
        id: mod.id,
        name: mod.name,
        shortRule: mod.shortRule,
        lootSummary: mod.lootSummary,
        accentHex: mod.accentHex,
      };
    }

    const tcat = world.enemies.find((e) => e.kind === 'treasure_cat');
    const status = tracker.status;
    let etaSec: number | undefined;
    if (tcat) {
      const dir = tcat.treasureDir ?? 1;
      const distLeft =
        dir > 0 ? Math.max(0, WORLD_W + 64 - tcat.x) : Math.max(0, tcat.x + 64);
      etaSec = Math.max(1, Math.ceil(distLeft / TREASURE_CAT_SPEED));
    }

    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      statusLabel:
        status === 'incoming'
          ? 'INCOMING'
          : status === 'active'
            ? 'INTERCEPT'
            : status === 'defeated'
              ? 'BAZAAR OPENED'
              : 'ESCAPED',
      treasureCatHpPct: tcat
        ? Math.max(0, Math.ceil((tcat.hp / tcat.maxHp) * 100))
        : undefined,
      treasureCatDir: tracker.dir,
      treasureCatEtaSec: etaSec,
    };
  },
};

const ALL_FOUR_EDGES: SpawnEdge[] = ['top', 'right', 'bottom', 'left'];

/**
 * Pincer Swarm edge pair for a burst index: alternates the vertical axis (top + bottom) and the
 * horizontal axis (left + right) so each salvo closes from two opposite edges at once.
 */
export function getPincerEdgePair(burstIndex: number): [SpawnEdge, SpawnEdge] {
  return Math.abs(Math.floor(burstIndex)) % 2 === 0 ? ['top', 'bottom'] : ['left', 'right'];
}

const swarmModifierHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.swarm,
  alertTone: 'swarm',

  setupWave({ world }, waveNum) {
    // Pincer bursts: each salvo closes from two OPPOSITE edges at once (2 + 2 units), alternating
    // the axis per burst. Every regular spawn already arrives 360° with chevrons, so the pincer
    // (escape along the perpendicular axis) is what keeps this modifier distinct.
    const burstCount = Math.min(8, 4 + Math.floor(waveNum * 0.6));
    const perBurst = 4; // 2 per side, two opposite edges
    const totalEnemies = Math.min(32, burstCount * perBurst);
    const interBurstDelay = Math.max(1.35, 2.25 - waveNum * 0.08);
    const eliteSlots = new Set<number>([
      Math.max(4, Math.floor(totalEnemies * 0.55)),
      totalEnemies - 1,
    ]);

    const [lightKind, heavyKind, sniperKind] = world.biomeRegularKinds;
    const pickKind = (): EnemyKind => {
      const r = Math.random();
      if (r > 0.76) return sniperKind;
      if (r > 0.48) return heavyKind;
      return lightKind;
    };

    let idx = 0;
    for (let b = 0; b < burstCount && idx < totalEnemies; b += 1) {
      const pair = getPincerEdgePair(b + waveNum);
      for (let k = 0; k < perBurst && idx < totalEnemies; k += 1) {
        const edge = pair[k % 2];
        const kind = pickKind();
        world.waveSpawnQueue.push({
          kind,
          delay: k === 0 ? (b === 0 ? 0.35 : interBurstDelay) : 0,
          isElite: eliteSlots.has(idx),
          edge,
        });
        idx += 1;
      }
    }
    return true;
  },

  pickSpawnEdge(): SpawnEdge {
    return ALL_FOUR_EDGES[Math.floor(Math.random() * ALL_FOUR_EDGES.length)];
  },

  // Edge warnings, safe entry points and delayed spawning are handled generically by the
  // engine's spawn director for every regular edge spawn (see engine/spawnDirector.ts).
  update() {},

  isBlockingWaveClear() {
    return false;
  },

  getHudInfo() {
    const mod = this.spec;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
    };
  },
};

const aceSquadronModifierHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.ace_squadron,
  alertTone: 'event',

  setupWave() {
    return false;
  },

  selectEliteIndices(waveNum, scaledCount) {
    const eliteIndices = new Set<number>();
    const targetElites = waveNum >= 4 ? 3 : 2;
    for (let eIdx = 0; eIdx < targetElites; eIdx += 1) {
      const slot = Math.min(
        scaledCount - 1,
        Math.max(1, Math.round(((eIdx + 1) / (targetElites + 1)) * scaledCount))
      );
      eliteIndices.add(slot);
    }
    return eliteIndices;
  },

  update() {
    // No ongoing timer hazards; Ace Squadron operates through extra Elite spawns
  },

  isBlockingWaveClear() {
    return false;
  },

  getHudInfo(world) {
    const mod = this.spec;
    const elitesLeft =
      world.enemies.filter((e) => e.isElite).length +
      world.waveSpawnQueue.filter((q) => q.isElite).length;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      statusLabel: elitesLeft > 0 ? `${elitesLeft} Elites Left` : 'Elites Cleared',
    };
  },
};

const flakBarrageModifierHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.flak_barrage,
  alertTone: 'event',

  setupWave({ world }) {
    world.flakCooldown = 1.2;
    return false;
  },

  update(ctx, dt) {
    const { world } = ctx;
    const combatActive =
      (world.enemies.length > 0 || world.waveSpawnQueue.length > 0) &&
      world.bossLootWindowSec <= 0;
    const isBountyFinale = Boolean(world.activeBounty && world.wave >= world.totalStageWaves);
    if (combatActive) {
      world.flakCooldown -= dt;
      if (world.flakCooldown <= 0) {
        // Intense heavy anti-air artillery salvo (calmer during boss finale so boss mechanics stay readable)
        const ringCount = isBountyFinale
          ? 3
          : world.activeBounty
            ? Math.min(5, 3 + Math.floor((world.wave + 1) / 2))
            : Math.min(8, 4 + Math.floor((world.wave + 1) / 2));
        const placed: Array<{ x: number; y: number }> = [];
        for (let r = 0; r < ringCount; r += 1) {
          let fx = 100 + Math.random() * (WORLD_W - 200);
          let fy = 105 + Math.random() * (WORLD_H - 195);
          let radius = isBountyFinale
            ? 74 + Math.round(Math.random() * 12)
            : 84 + Math.round(Math.random() * 24);
          let duration = isBountyFinale ? 1.25 : radius >= 98 ? 1.1 : 0.95;

          if (r === 0) {
            // Ring 0 leads Barnaby's active flight trajectory tightly
            const leadX = world.player.x + world.player.vx * 0.42;
            const leadY = world.player.y + world.player.vy * 0.42;
            const ang = Math.random() * Math.PI * 2;
            const dist = 18 + Math.random() * 38;
            fx = Math.max(96, Math.min(WORLD_W - 96, leadX + Math.cos(ang) * dist));
            fy = Math.max(96, Math.min(WORLD_H - 92, leadY + Math.sin(ang) * dist));
            radius = isBountyFinale ? 78 : world.activeBounty ? 82 : 90;
            duration = isBountyFinale ? 1.22 : 0.98;
          } else if (r === 1) {
            // Ring 1 brackets a nearby flanking escape corridor (forces deliberate weaving)
            const ang = Math.random() * Math.PI * 2;
            const dist = 105 + Math.random() * 58;
            fx = Math.max(96, Math.min(WORLD_W - 96, world.player.x + Math.cos(ang) * dist));
            fy = Math.max(96, Math.min(WORLD_H - 92, world.player.y + Math.sin(ang) * dist));
            radius = isBountyFinale ? 76 : world.activeBounty ? 80 : 86;
            duration = isBountyFinale ? 1.28 : 1.04;
          } else {
            // Carpet flak saturation across the combat sky with guaranteed dodge corridors
            for (let tries = 0; tries < 8; tries += 1) {
              const tx = 96 + Math.random() * (WORLD_W - 192);
              const ty = 104 + Math.random() * (WORLD_H - 190);
              const farEnough = placed.every(
                (pt) => Math.hypot(tx - pt.x, ty - pt.y) >= 112
              );
              if (farEnough) {
                fx = tx;
                fy = ty;
                break;
              }
            }
          }
          placed.push({ x: fx, y: fy });
          const bountyDodgeMult = world.activeBounty ? 1.22 : 1.0;
          world.flakZones.push({
            x: fx,
            y: fy,
            radius,
            age: 0,
            duration: Number((duration * bountyDodgeMult).toFixed(3)),
          });
        }
        world.flakCooldown = isBountyFinale
          ? 3.1
          : Math.max(1.5, 2.2 - world.wave * 0.05) + (world.activeBounty ? 0.55 : 0);
      }
    }

    for (let i = world.flakZones.length - 1; i >= 0; i -= 1) {
      const z = world.flakZones[i];
      z.age += dt;
      if (z.age >= z.duration) {
        world.flakZones.splice(i, 1);
        spawnBlastRing(world, z.x, z.y, z.radius, '#F97316', true);
        spawnExplosionParticles(world, z.x, z.y, '#FB923C', 16);
        // Authentic dark anti-aircraft flak smoke puffs + hot brass shrapnel streaks
        for (let s = 0; s < 10; s += 1) {
          const ang = (s / 10) * Math.PI * 2 + Math.random() * 0.4;
          const dist = Math.random() * z.radius * 0.48;
          const spd = 18 + Math.random() * 44;
          spawnParticle(
            world,
            z.x + Math.cos(ang) * dist,
            z.y + Math.sin(ang) * dist,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd - 8,
            10 + Math.random() * 11,
            0.55 + Math.random() * 0.45,
            s % 2 === 0 ? '#1E293B' : '#334155',
            0.94,
            'smoke'
          );
        }
        for (let k = 0; k < 12; k += 1) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 120 + Math.random() * 210;
          spawnParticle(
            world,
            z.x,
            z.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            3.2 + Math.random() * 2.4,
            0.22 + Math.random() * 0.24,
            k % 3 === 0 ? '#FEF08A' : '#F97316',
            0.9,
            'spark',
            ang
          );
        }
        soundEngine.playFlakDetonate();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 5.2);

        if (
          world.player.invulnTimer <= 0 &&
          distToPlayerHitbox(world.player, z.x, z.y) <= z.radius
        ) {
          const waveLv =
            world.activeBounty?.scaling.enemyLevel ??
            world.activeStage?.areaLevel ??
            getEnemyLevel(world.wave);
          // Heavy anti-air shell impact (scales crisply with Area Level)
          const atk = getScaledEnemyAttack('body_collision', waveLv, false);
          ctx.damagePlayer(atk.damage, atk.accuracy, true, false, 'modifier.flak_barrage');
        }
      }
    }
  },

  isBlockingWaveClear() {
    return false;
  },

  getHudInfo(world) {
    const mod = this.spec;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      statusLabel:
        world.flakZones.length > 0 ? `${world.flakZones.length} Incoming` : undefined,
    };
  },

  renderUnderLayer(world, ctx) {
    for (const z of world.flakZones) {
      const t = Math.max(0, Math.min(1, z.age / z.duration));
      const hot = t > 0.72;
      ctx.save();
      ctx.translate(z.x, z.y);

      // Soft crimson-orange optical danger wash
      const wash = ctx.createRadialGradient(0, 0, 6, 0, 0, z.radius);
      wash.addColorStop(0, `rgba(251, 54, 64, ${0.18 + t * 0.24})`);
      wash.addColorStop(0.75, `rgba(249, 115, 22, ${0.09 + t * 0.16})`);
      wash.addColorStop(1, 'rgba(249, 115, 22, 0.02)');
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.fill();

      // Expanding inner detonation fuse ring + translucent fill
      ctx.fillStyle = `rgba(251, 54, 64, ${0.12 + t * 0.28})`;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * t, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hot ? 'rgba(254, 240, 138, 0.9)' : 'rgba(253, 186, 116, 0.75)';
      ctx.lineWidth = hot ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * t, 0, Math.PI * 2);
      ctx.stroke();

      // Concentric mid-range altitude guide circle
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.26)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * 0.55, 0, Math.PI * 2);
      ctx.stroke();

      // Outer dashed rangefinder perimeter with dark-ink backing
      ctx.strokeStyle = 'rgba(11, 17, 30, 0.55)';
      ctx.lineWidth = hot ? 4.4 : 3.4;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hot ? '#FB3640' : 'rgba(249, 115, 22, 0.92)';
      ctx.lineWidth = hot ? 2.8 : 2.0;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Imminent detonation closing flash ring
      if (t > 0.78) {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * Math.max(0.15, 1 - (t - 0.78) * 1.6), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Rotating vintage brass optical rangefinder reticle ticks + diagonal vernier hairlines
      ctx.save();
      ctx.rotate(world.totalTime * 1.8);
      ctx.strokeStyle = hot ? 'rgba(254, 240, 138, 0.9)' : 'rgba(254, 215, 170, 0.75)';
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (z.radius - 14), Math.sin(a) * (z.radius - 14));
        ctx.lineTo(Math.cos(a) * (z.radius + 6), Math.sin(a) * (z.radius + 6));
        ctx.stroke();
      }
      // Counter-tick vernier markers at 45 deg
      ctx.strokeStyle = 'rgba(212, 160, 72, 0.52)';
      ctx.lineWidth = 1.1;
      for (let k = 0; k < 4; k += 1) {
        const a = ((k + 0.5) / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (z.radius - 8), Math.sin(a) * (z.radius - 8));
        ctx.lineTo(Math.cos(a) * (z.radius - 1), Math.sin(a) * (z.radius - 1));
        ctx.stroke();
      }
      ctx.restore();

      // Crisp center optical aiming pip
      ctx.strokeStyle = hot ? '#FEF08A' : 'rgba(254, 215, 170, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(-2.5, 0);
      ctx.moveTo(2.5, 0);
      ctx.lineTo(6, 0);
      ctx.moveTo(0, -6);
      ctx.lineTo(0, -2.5);
      ctx.moveTo(0, 2.5);
      ctx.lineTo(0, 6);
      ctx.stroke();

      ctx.fillStyle = hot ? '#FEF08A' : '#FB923C';
      ctx.beginPath();
      ctx.arc(0, 0, hot ? 2.4 : 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  },
};

const CROSSWIND_PERIOD_SEC = 5;

const crosswindModifierHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.high_altitude_crosswind,
  alertTone: 'event',

  setupWave({ world }) {
    world.crosswindTimer = CROSSWIND_PERIOD_SEC;
    world.crosswindDir = Math.random() < 0.5 ? 1 : -1;
    world.crosswindStrength = 0;
    return false;
  },

  // Player flight reads the wind as part of its target velocity (engine/playerUpdate.ts).
  update({ world }, dt) {
    world.crosswindTimer -= dt;
    if (world.crosswindTimer <= 0) {
      world.crosswindTimer = CROSSWIND_PERIOD_SEC;
      world.crosswindDir = world.crosswindDir >= 0 ? -1 : 1;
    }
    const sinceTurn = CROSSWIND_PERIOD_SEC - world.crosswindTimer;
    const gust = Math.min(1, sinceTurn / CROSSWIND_TURN_SEC, world.crosswindTimer / CROSSWIND_TURN_SEC);
    world.crosswindStrength = CROSSWIND_MAX_STRENGTH * gust;
  },

  isBlockingWaveClear() {
    return false;
  },

  getHudInfo(world) {
    const mod = this.spec;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      statusLabel: world.crosswindDir >= 0 ? 'GALE EAST →' : '← GALE WEST',
    };
  },
};

/** Speed beside the player. The whole crossing takes about 20 s of close flying. */
const ESCORT_CRUISE_SPEED = 60;
const ESCORT_ENTER_SPEED = 150;
/** With nobody left to fight, or the edge in reach, it opens the throttle by itself. */
const ESCORT_LEAVE_SPEED = 240;
/** Shots meant for the player land on it too, so the guard has to be worth more than that. */
const ESCORT_GUARDED_DAMAGE_MULT = 0.3;
const ESCORT_RAM_INTERVAL_SEC = 0.8;
/** Half-size of the hull for hits. */
const ESCORT_HALF_L = 80;
const ESCORT_HALF_W = 36;

function getEscortRoute(world: EngineWorldState) {
  const ab = world.arenaBounds;
  return {
    /** Where it stops coming in by itself and waits for the player. */
    waitX: ab.minX + 170,
    /** Past here the player cannot keep up, so it needs nobody. */
    freeX: ab.maxX - 90,
    exitX: Math.max(WORLD_W, ab.maxX) + 115,
  };
}

/** The route winds: one long bend each way with a smaller one laid over it. */
function getEscortRouteY(world: EngineWorldState, bend: number, x: number): number {
  const ab = world.arenaBounds;
  const { waitX, exitX } = getEscortRoute(world);
  const t = (x - waitX) / (exitX - waitX);
  const swing = Math.max(0, Math.min(125, (ab.maxY - ab.minY) * 0.5 - 130));
  const wave = Math.sin(t * Math.PI * 2.3) * 0.82 + Math.sin(t * Math.PI * 5.2) * 0.18;
  return (ab.minY + ab.maxY) * 0.5 + bend * swing * (t > 0 ? wave : 0);
}

function touchesEscort(escort: AirshipEscortState, x: number, y: number, radius: number): boolean {
  // In the hull's own frame, so a banked airship is hit where it is drawn
  const dx = x - escort.x;
  const dy = y - escort.y;
  const cos = Math.cos(escort.tilt);
  const sin = Math.sin(escort.tilt);
  const along = (dx * cos + dy * sin) / (ESCORT_HALF_L + radius);
  const across = (dy * cos - dx * sin) / (ESCORT_HALF_W + radius);
  return along * along + across * across <= 1;
}

const airshipEscortHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.airship_escort,
  alertTone: 'event',

  setupWave({ world }) {
    const act = world.activeEncounter?.act ?? world.activeStage?.actNumber ?? 1;
    const maxHp = 150 + act * 50;
    world.airshipEscort = {
      x: -110,
      y: WORLD_H * 0.5,
      speed: ESCORT_ENTER_SPEED,
      bend: Math.random() < 0.5 ? 1 : -1,
      tilt: 0,
      propAngle: 0,
      hp: maxHp,
      maxHp,
      auraRadius: 160,
      hitFlash: 0,
      guardFlash: 0,
      guard: 0,
      scrollX: 0,
      playerInSlipstream: false,
      destroyed: false,
      delivered: false,
      raiderShotTimer: 3.4,
      ramTimer: 0,
    };
    return false;
  },

  update({ world }, dt) {
    const escort = world.airshipEscort;
    if (!escort || escort.delivered) return;

    escort.hitFlash = Math.max(0, escort.hitFlash - dt);
    escort.guardFlash = Math.max(0, escort.guardFlash - dt);
    escort.ramTimer = Math.max(0, escort.ramTimer - dt);
    if (escort.destroyed) {
      escort.playerInSlipstream = false;
      return;
    }

    const p = world.player;
    escort.playerInSlipstream = Math.hypot(p.x - escort.x, p.y - escort.y) <= escort.auraRadius;
    const guarded = escort.playerInSlipstream;
    escort.guard += ((guarded ? 1 : 0) - escort.guard) * Math.min(1, dt * 7);
    if (guarded && p.dashCharges < p.maxDashCharges) {
      // Flying in its slipstream recharges Barrel-Roll 60% faster
      p.dashCooldownTimer = Math.max(0, p.dashCooldownTimer - dt * 0.6);
    }

    // It only makes way beside the player
    const { waitX, freeX, exitX } = getEscortRoute(world);
    const skyIsClear =
      world.wave >= world.totalStageWaves &&
      world.enemies.length + world.waveSpawnQueue.length + world.spawnWarnings.length === 0;
    const wantedSpeed =
      escort.x < waitX
        ? ESCORT_ENTER_SPEED
        : skyIsClear || escort.x > freeX
          ? ESCORT_LEAVE_SPEED
          : guarded
            ? ESCORT_CRUISE_SPEED
            : 0;
    escort.speed += (wantedSpeed - escort.speed) * Math.min(1, dt * 2.6);
    const ahead = getEscortRouteY(world, escort.bend, escort.x + 8);
    const heading = Math.atan2(ahead - getEscortRouteY(world, escort.bend, escort.x), 8);
    escort.x += Math.cos(heading) * escort.speed * dt;
    escort.y = getEscortRouteY(world, escort.bend, escort.x);
    escort.tilt += (heading * 0.8 - escort.tilt) * Math.min(1, dt * 3);
    escort.propAngle += dt * (7 + escort.speed * 0.45);
    escort.scrollX += dt * (50 + escort.speed * 3);

    if (escort.x >= exitX) {
      escort.delivered = true;
      soundEngine.playBeaconSecured();
      return;
    }

    /** The hull bar and the sparks tell the story: no numbers. */
    const damageEscort = (amount: number, x: number, y: number) => {
      escort.hp = Math.max(0, escort.hp - amount * (guarded ? ESCORT_GUARDED_DAMAGE_MULT : 1));
      if (guarded) escort.guardFlash = 0.3;
      else escort.hitFlash = 0.25;
      for (let i = 0; i < 4; i += 1) {
        const angle = Math.atan2(y - escort.y, x - escort.x) + (i - 1.5) * 0.45;
        spawnParticle(
          world,
          x,
          y,
          Math.cos(angle) * 130,
          Math.sin(angle) * 130,
          0.32,
          3.5,
          guarded ? '#A7F3D0' : '#FB923C'
        );
      }
      if (escort.hp > 0) return;
      escort.destroyed = true;
      for (const dx of [-48, 0, 48]) {
        spawnExplosionParticles(world, escort.x + dx, escort.y, '#F59E0B', 14);
      }
      spawnBlastRing(world, escort.x, escort.y, 120, '#F59E0B', false, 'circle', 0.45);
      spawnFloatingText(world, escort.x, escort.y - 24, 'AIRSHIP LOST · NO TUNE-UP', '#FCA5A5', 1.2);
      soundEngine.playExplosion();
    };

    for (const eb of world.enemyBullets) {
      if (!eb.active || !touchesEscort(escort, eb.x, eb.y, eb.radius)) continue;
      eb.active = false;
      damageEscort(12, eb.x, eb.y);
      if (escort.destroyed) return;
    }

    // Raiders that ram it bounce off
    for (const e of world.enemies) {
      if (e.hp <= 0 || !touchesEscort(escort, e.x, e.y, e.radius)) continue;
      const pushAngle = Math.atan2(e.y - escort.y, e.x - escort.x);
      const along = Math.cos(pushAngle - escort.tilt) / (ESCORT_HALF_L + e.radius);
      const across = Math.sin(pushAngle - escort.tilt) / (ESCORT_HALF_W + e.radius);
      const reach = 1 / Math.hypot(along, across) + 14;
      if (escort.ramTimer <= 0) {
        escort.ramTimer = ESCORT_RAM_INTERVAL_SEC;
        damageEscort(16, e.x, e.y);
      }
      e.x = escort.x + Math.cos(pushAngle) * reach;
      e.y = escort.y + Math.sin(pushAngle) * reach;
      if (escort.destroyed) return;
    }

    // The nearest raider takes a shot at it, so screening it pays
    escort.raiderShotTimer -= dt;
    if (escort.raiderShotTimer <= 0) {
      let closest: (typeof world.enemies)[number] | null = null;
      let bestDist = Infinity;
      for (const e of world.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - escort.x, e.y - escort.y);
        if (d < bestDist) {
          bestDist = d;
          closest = e;
        }
      }
      if (closest) {
        escort.raiderShotTimer = 2.4;
        spawnEnemyBullet(
          world,
          closest.x,
          closest.y,
          Math.atan2(escort.y - closest.y, escort.x - closest.x),
          215,
          6,
          'crimson_orb',
          { damage: 10, accuracy: 0.9, isHeavy: false, isBoss: false },
          5.5
        );
      }
    }
  },

  isBlockingWaveClear() {
    // Inter-wave transitions advance normally; final victory waits for the airship to leave in waveSpawner.ts
    return false;
  },

  getHudInfo(world) {
    const mod = this.spec;
    const escort = world.airshipEscort;
    const hull = escort ? Math.ceil((escort.hp / Math.max(1, escort.maxHp)) * 100) : 100;
    const { waitX, exitX } = getEscortRoute(world);
    const crossed = escort ? Math.max(0, Math.min(1, (escort.x - waitX) / (exitX - waitX))) : 0;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      progress: escort?.destroyed ? undefined : crossed,
      failed: escort?.destroyed ?? false,
      statusLabel: escort?.destroyed
        ? 'AIRSHIP LOST · CLEAR RAIDERS'
        : escort?.delivered
          ? 'AWAY SAFE'
          : escort && escort.speed < 20 && !escort.playerInSlipstream
            ? `WAITING FOR YOU · HULL ${hull}%`
            : `UNDER WAY · HULL ${hull}%`,
    };
  },

  renderUnderLayer(world, ctx) {
    const escort = world.airshipEscort;
    if (!escort) return;

    ctx.save();
    // Wind streaks, faster while the airship makes way
    const ab = world.arenaBounds;
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.18)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 14; i += 1) {
      const y = ab.minY + ((i * 53 + 29) % Math.max(1, ab.maxY - ab.minY));
      const len = 58 + (i % 4) * 28;
      const speedMult = i % 2 === 0 ? 1 : 0.65;
      const x = WORLD_W - ((escort.scrollX * speedMult + i * 173) % (WORLD_W + len));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }

    if (!escort.destroyed && !escort.delivered) {
      drawAirshipRoute(ctx, escort, (x) => getEscortRouteY(world, escort.bend, x), ab.maxX);
      drawPostalAirship(ctx, escort, world.totalTime);
    }
    ctx.restore();
  },
};

const STORMFRONT_WALL_INTERVAL_SEC = 4.6;
const STORMFRONT_TELEGRAPH_SEC = 1.15;
const STORMFRONT_WALL_SPEED = 205;
const STORMFRONT_GATE_HALF_H = 92;

const stormfrontSlalomHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.stormfront_slalom,
  alertTone: 'event',

  setupWave({ world }) {
    world.stormfrontSlalom = {
      walls: [],
      nextWallTimer: 1.9,
      nextDir: -1,
      gatesCleared: 0,
      tailwindTimer: 0,
    };
    return false;
  },

  update(ctx, dt) {
    const { world } = ctx;
    const slalom = world.stormfrontSlalom;
    if (!slalom) return;

    if (slalom.tailwindTimer > 0) {
      slalom.tailwindTimer = Math.max(0, slalom.tailwindTimer - dt);
    }

    const ab = world.arenaBounds;
    const hasCombat = world.enemies.length > 0 || world.waveSpawnQueue.length > 0;
    if (hasCombat) {
      slalom.nextWallTimer -= dt;
      if (slalom.nextWallTimer <= 0) {
        slalom.nextWallTimer = STORMFRONT_WALL_INTERVAL_SEC;
        const dir = slalom.nextDir;
        slalom.nextDir = dir === -1 ? 1 : -1;
        const margin = STORMFRONT_GATE_HALF_H + 54;
        const minGapY = ab.minY + margin;
        const maxGapY = ab.maxY - margin;
        const gapY = minGapY + Math.random() * Math.max(20, maxGapY - minGapY);
        slalom.walls.push({
          x: dir === -1 ? ab.maxX - 18 : ab.minX + 18,
          vx: dir * STORMFRONT_WALL_SPEED,
          width: 46,
          gapY,
          gapHalfHeight: STORMFRONT_GATE_HALF_H,
          telegraphTimer: STORMFRONT_TELEGRAPH_SEC,
          maxTelegraphSec: STORMFRONT_TELEGRAPH_SEC,
          active: false,
          passed: false,
          hitIcd: 0,
        });
      }
    }

    const p = world.player;
    const act = world.activeEncounter?.act ?? world.activeStage?.actNumber ?? 1;

    for (let i = slalom.walls.length - 1; i >= 0; i -= 1) {
      const wall = slalom.walls[i];
      if (wall.hitIcd > 0) wall.hitIcd = Math.max(0, wall.hitIcd - dt);

      if (!wall.active) {
        wall.telegraphTimer -= dt;
        if (wall.telegraphTimer <= 0) {
          wall.active = true;
        }
        continue;
      }

      wall.x += wall.vx * dt;

      // Check player crossing the wall column
      if (Math.abs(p.x - wall.x) <= wall.width * 0.5 + 10) {
        const inGate = Math.abs(p.y - wall.gapY) <= wall.gapHalfHeight + 14;
        if (inGate) {
          if (!wall.passed) {
            wall.passed = true;
            slalom.gatesCleared += 1;
            slalom.tailwindTimer = 2.6;
            world.scripCollectedInEncounter += 5;
            p.dashCharges = Math.min(p.maxDashCharges, p.dashCharges + 1);
            spawnBlastRing(world, p.x, p.y, 76, '#FBBF24', true, 'circle', 0.35);
            spawnFloatingText(world, p.x, p.y - 26, '+5 SCRIP · TAILWIND!', '#FDE047', 1.1);
            soundEngine.playPickup();
          }
        } else if (p.dashTimer <= 0 && wall.hitIcd <= 0) {
          wall.hitIcd = 0.75;
          ctx.damagePlayer(10 + act * 2, 1.0, false, false, 'Stormfront Squall');
        }
      }

      // Remove off-screen wall
      if (wall.x < ab.minX - 80 || wall.x > ab.maxX + 80) {
        slalom.walls.splice(i, 1);
      }
    }
  },

  isBlockingWaveClear() {
    return false;
  },

  getHudInfo(world) {
    const mod = this.spec;
    const slalom = world.stormfrontSlalom;
    const gates = slalom?.gatesCleared ?? 0;
    const surging = (slalom?.tailwindTimer ?? 0) > 0;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      statusLabel: surging ? `TAILWIND SURGE · ${gates} GATES` : `GATES PASSED: ${gates}`,
    };
  },

  renderUnderLayer(world, ctx) {
    for (const wall of world.stormfrontSlalom?.walls ?? []) {
      drawStormWall(ctx, wall, world.arenaBounds, world.totalTime);
    }
  },
};

const RIVAL_ACE_CALLSIGNS: Record<1 | 2 | 3, string> = {
  1: 'Capt. Vesper',
  2: 'Lt. Kestrel',
  3: 'Cmdr. Sable',
};

const rivalAceDuelHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.rival_ace_duel,
  alertTone: 'event',

  setupWave({ world }) {
    const act = (world.activeEncounter?.act ?? 1) as 1 | 2 | 3;
    world.rivalAceDuel = {
      enemyId: null,
      callsign: RIVAL_ACE_CALLSIGNS[act] ?? 'Capt. Vesper',
      dashTimer: 3.2,
      dashTelegraph: 0,
      dashTargetX: WORLD_W * 0.5,
      dashTargetY: WORLD_H * 0.5,
      dashActiveTimer: 0,
      dashVx: 0,
      dashVy: 0,
      defeated: false,
    };
    return false;
  },

  update({ world }, dt) {
    const duel = world.rivalAceDuel;
    if (!duel || duel.defeated) return;

    // Bind to the spawned Rival Ace miniboss once it materializes
    if (duel.enemyId === null) {
      const rival = world.enemies.find((e) => e.isMiniboss && e.hp > 0);
      if (rival) {
        duel.enemyId = rival.id;
        const aceProfile = getAceMinibossProfile(rival.kind);
        const hasNamedAce = aceProfile.name !== 'Ace Wing Commander';
        const callsign = hasNamedAce ? aceProfile.name : duel.callsign;
        duel.callsign = callsign;
        rival.minibossName = callsign;
        rival.minibossSubtitle = hasNamedAce ? aceProfile.subtitle : 'Rival Ace Duelist';
        // Trim HP slightly so 1v1 Sky Event duel feels snappy (~25-35s)
        rival.maxHp = Math.round(rival.maxHp * 0.78);
        rival.hp = Math.min(rival.hp, rival.maxHp);
        spawnFloatingText(
          world,
          rival.x,
          rival.y - rival.radius - 16,
          `${callsign.toUpperCase()} CHALLENGES YOU!`,
          '#F9A8D4',
          1.2
        );
      }
      return;
    }

    const rival = world.enemies.find((e) => e.id === duel.enemyId && e.hp > 0);
    if (!rival) {
      duel.defeated = true;
      return;
    }

    const ab = world.arenaBounds;
    if (duel.dashActiveTimer > 0) {
      duel.dashActiveTimer = Math.max(0, duel.dashActiveTimer - dt);
      rival.x = Math.max(ab.minX + 36, Math.min(ab.maxX - 36, rival.x + duel.dashVx * dt));
      rival.y = Math.max(ab.minY + 36, Math.min(ab.maxY - 36, rival.y + duel.dashVy * dt));
      return;
    }

    if (duel.dashTelegraph > 0) {
      duel.dashTelegraph -= dt;
      if (duel.dashTelegraph <= 0) {
        const angle = Math.atan2(duel.dashTargetY - rival.y, duel.dashTargetX - rival.x);
        const speed = 520;
        duel.dashVx = Math.cos(angle) * speed;
        duel.dashVy = Math.sin(angle) * speed;
        duel.dashActiveTimer = 0.42;
        duel.dashTimer = 5.0;
        // Crisp 3-shot brass duel burst along the strafing pass
        const act = world.activeEncounter?.act ?? 1;
        const attack = getScaledEnemyAttack(rival.kind, getEnemyLevel(act), true);
        for (const offset of [-0.24, 0, 0.24]) {
          const shotAngle = angle + offset;
          spawnEnemyBullet(
            world,
            rival.x,
            rival.y,
            shotAngle,
            285,
            5.5,
            'magenta_needle',
            attack,
            5.0
          );
        }
        spawnBlastRing(world, rival.x, rival.y, 44, '#F472B6', false, 'circle', 0.28);
      }
      return;
    }

    duel.dashTimer -= dt;
    if (duel.dashTimer <= 0) {
      duel.dashTelegraph = 0.85;
      duel.dashTargetX = world.player.x;
      duel.dashTargetY = world.player.y;
    }
  },

  isBlockingWaveClear() {
    return false;
  },

  getHudInfo(world) {
    const mod = this.spec;
    const duel = world.rivalAceDuel;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      staysWithBoss: false,
      statusLabel: duel?.defeated ? 'DUEL WON' : `1V1 · ${(duel?.callsign ?? 'RIVAL ACE').toUpperCase()}`,
    };
  },

  renderUnderLayer(world, ctx) {
    const duel = world.rivalAceDuel;
    if (!duel || duel.defeated || duel.dashTelegraph <= 0 || duel.enemyId === null) return;

    const rival = world.enemies.find((e) => e.id === duel.enemyId && e.hp > 0);
    if (!rival) return;

    ctx.save();
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(rival.x, rival.y);
    ctx.lineTo(duel.dashTargetX, duel.dashTargetY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(duel.dashTargetX, duel.dashTargetY, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },
};

export const WAVE_MODIFIER_HANDLERS: Record<WaveModifierId, WaveModifierHandler> = {
  hold_the_line: holdTheLineHandler,
  treasure_cat: treasureCatModifierHandler,
  swarm: swarmModifierHandler,
  ace_squadron: aceSquadronModifierHandler,
  flak_barrage: flakBarrageModifierHandler,
  high_altitude_crosswind: crosswindModifierHandler,
  airship_escort: airshipEscortHandler,
  stormfront_slalom: stormfrontSlalomHandler,
  rival_ace_duel: rivalAceDuelHandler,
};
