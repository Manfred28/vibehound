import { soundEngine } from './audio';
import { getEnemyLevel, getScaledEnemyAttack } from './enemies/scaling';
import { TREASURE_CAT_SPEED } from './enemyRegistry';
import {
  CROSSWIND_MAX_STRENGTH,
  CROSSWIND_TURN_SEC,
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
    shortRule: 'Stay inside beacon to charge',
    bannerSubtitle: 'Hold airspace beacon against escalating pincer waves',
    lootSummary: '+25% Drops · Very High Luck · Ace Cache',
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
    shortRule: 'Crack open the Gilded Baron & Elite escort for Scrip + Bazaar',
    bannerSubtitle: 'Intercept the Gilded Baron & Elite escort to open his Bazaar',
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
    shortRule: 'Squadrons close in from opposite edges at once',
    bannerSubtitle: 'Heavy squadrons closing from opposite edges',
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
    shortRule: 'Multiple Elite Aces incoming',
    bannerSubtitle: 'Veteran feline aces hunting in formation',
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
    shortRule: 'Weave through heavy anti-air artillery salvos',
    bannerSubtitle: 'Heavy anti-air artillery saturating the airspace',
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
    shortRule: 'Periodic gale gusts push aircraft laterally — weave with Barrel-Roll',
    bannerSubtitle: 'Shearing high-altitude crosswinds sweeping across the sky',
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
    shortRule: 'Protect the postal dirigible cruising east — slipstream recharges Barrel-Roll faster',
    bannerSubtitle: 'Sideways convoy flight — screen incoming raiders from the postal dirigible',
    lootSummary: 'Field Tune-Up Reward (if dirigible survives)',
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
    shortRule: 'Thread amber storm gates for Tailwind surges, Roll refresh & bonus Scrip',
    bannerSubtitle: 'Rolling lightning squalls sweeping the sky — thread the amber gates',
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
    shortRule: '1-on-1 aerial duel — watch the golden dive line and counter-strafe',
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

const holdTheLineHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.hold_the_line,
  alertTone: 'event',

  setupWave({ world }, waveNum) {
    // Contested Airspace Beacon near the arena centre (360° arena: reinforcements arrive from every edge)
    world.holdZone = {
      x: WORLD_W * 0.5 + (Math.random() - 0.5) * 160,
      y: WORLD_H * 0.5 + (Math.random() - 0.5) * 60,
      radius: 186,
      progress: 0,
      isPlayerInside: false,
      completed: false,
      intensityTier: 1,
      reinforceTimer: 2.5,
      eliteSpawnedForTier2: false,
      tier3ElitesSpawned: 0,
    };
    // Manageable opening skirmish; reinforcement director escalates fairly while beacon < 100%
    const [lightKind, heavyKind, sniperKind] = world.biomeRegularKinds;
    const introCount = 3;
    for (let i = 0; i < introCount; i += 1) {
      let kind: EnemyKind = lightKind;
      if (i === introCount - 1 && waveNum >= 2) kind = sniperKind;
      else if (i === 1) kind = heavyKind;
      world.waveSpawnQueue.push({
        kind,
        delay: i === 0 ? 0.45 : 0.7,
        isElite: false,
      });
    }
    return true;
  },

  update(ctx, dt) {
    const { world } = ctx;
    const hz = world.holdZone;
    if (!hz) return;

    const dx = world.player.x - hz.x;
    const dy = world.player.y - hz.y;
    hz.isPlayerInside = dx * dx + dy * dy <= hz.radius * hz.radius;

    if (!hz.completed) {
      if (hz.isPlayerInside) {
        // 11.5 seconds cumulative hold time to reach 100%; pauses cleanly when outside (non-punitive)
        hz.progress = Math.min(1, hz.progress + dt / 11.5);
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

      // Escalating reinforcement director with fair caps so dodging inside the beacon is viable
      hz.reinforceTimer -= dt;
      const maxActive = 4 + hz.intensityTier; // T1=5, T2=6, T3=7
      if (hz.reinforceTimer <= 0) {
        if (world.enemies.length < maxActive) {
          const burst = hz.intensityTier === 1 ? 1 : 2;
          const room = Math.max(1, maxActive - world.enemies.length);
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
            if (activeElites + elitesAddedThisBurst < 1) {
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

            // Queue through the engine's spawn director: stage-weighted edge, chevron warning and
            // >=220px safe entry, same as any other regular spawn.
            world.waveSpawnQueue.push({ kind, delay: 0.12, isElite: spawnElite });
          }
        }
        hz.reinforceTimer =
          hz.intensityTier === 1 ? 2.85 : hz.intensityTier === 2 ? 2.35 : 1.95;
      }

      if (hz.progress >= 1) {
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
      }
    }
  },

  isBlockingWaveClear(world) {
    return Boolean(world.holdZone && !world.holdZone.completed);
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
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary,
      accentHex: mod.accentHex,
      progress: hz.progress,
      statusLabel: hz.completed
        ? 'SECURED'
        : hz.isPlayerInside
          ? 'HOLDING'
          : 'PAUSED',
      intensityTier: hz.intensityTier,
    };
  },

  renderUnderLayer(world, ctx) {
    const hz = world.holdZone;
    if (!hz) return;

    const holding = hz.isPlayerInside || hz.completed;
    const activeColor = holding ? '#34D399' : '#F59E0B';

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

    // Expanding emerald sonar capture pulse while Barnaby is actively charging the beacon
    if (hz.isPlayerInside && !hz.completed) {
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
    ctx.rotate(-world.totalTime * (hz.isPlayerInside ? 0.32 : 0.09));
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

    // Clockwise rotating 16-tick brass aviation vernier scale & 4 cardinal diamonds
    ctx.save();
    ctx.rotate(world.totalTime * (hz.isPlayerInside ? 0.55 : 0.14));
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
    const statusText = hz.completed
      ? 'BEACON SECURED · 100%'
      : hz.isPlayerInside
        ? `HOLDING · T${hz.intensityTier} · ${pct}%`
        : `ENTER BEACON · T${hz.intensityTier} · ${pct}%`;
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

const airshipEscortHandler: WaveModifierHandler = {
  spec: WAVE_MODIFIERS.airship_escort,
  alertTone: 'event',

  setupWave({ world }) {
    const act = world.activeEncounter?.act ?? world.activeStage?.actNumber ?? 1;
    const maxHp = 120 + act * 30;
    world.airshipEscort = {
      x: 225,
      y: WORLD_H * 0.5,
      vy: 42,
      hp: maxHp,
      maxHp,
      radius: 44,
      auraRadius: 150,
      hitFlash: 0,
      scrollX: 0,
      playerInSlipstream: false,
      destroyed: false,
      raiderShotTimer: 2.2,
    };
    return false;
  },

  update({ world }, dt) {
    const escort = world.airshipEscort;
    if (!escort) return;

    // Continuous right-to-left parallax scroll for sideways convoy flight feel
    escort.scrollX = (escort.scrollX + 260 * dt) % WORLD_W;
    if (escort.hitFlash > 0) escort.hitFlash = Math.max(0, escort.hitFlash - dt);

    if (escort.destroyed) {
      escort.playerInSlipstream = false;
      return;
    }

    const ab = world.arenaBounds;
    const minY = ab.minY + 135;
    const maxY = ab.maxY - 135;
    escort.y += escort.vy * dt;
    if (escort.y <= minY) {
      escort.y = minY;
      escort.vy = Math.abs(escort.vy);
    } else if (escort.y >= maxY) {
      escort.y = maxY;
      escort.vy = -Math.abs(escort.vy);
    }

    // Slipstream aura: staying near the dirigible recharges Barrel-Roll 60% faster
    const p = world.player;
    const playerDist = Math.hypot(p.x - escort.x, p.y - escort.y);
    escort.playerInSlipstream = playerDist <= escort.auraRadius;
    if (escort.playerInSlipstream && p.dashCharges < p.maxDashCharges) {
      p.dashCooldownTimer = Math.max(0, p.dashCooldownTimer - dt * 0.6);
    }

    const damageEscort = (amount: number) => {
      if (escort.destroyed) return;
      escort.hp = Math.max(0, escort.hp - amount);
      escort.hitFlash = 0.25;
      spawnFloatingText(world, escort.x, escort.y - escort.radius - 8, `-${amount}`, '#FCA5A5', 14);
      if (escort.hp <= 0) {
        escort.destroyed = true;
        spawnExplosionParticles(world, escort.x, escort.y, '#F59E0B', 26);
        spawnBlastRing(world, escort.x, escort.y, 120, '#F59E0B', false, 'circle', 0.45);
        spawnFloatingText(
          world,
          escort.x,
          escort.y - 24,
          'AIRSHIP LOST · BONUS FORFEITED',
          '#FCA5A5',
          15
        );
        soundEngine.playExplosion();
      }
    };

    // Intercept enemy bullets hitting the dirigible
    for (const eb of world.enemyBullets) {
      if (!eb.active) continue;
      if (Math.hypot(eb.x - escort.x, eb.y - escort.y) <= escort.radius + eb.radius) {
        eb.active = false;
        spawnParticle(world, eb.x, eb.y, -eb.vx * 0.15, -eb.vy * 0.15, 0.28, 3.5, '#FDE68A');
        damageEscort(12);
        if (escort.destroyed) return;
      }
    }

    // Repel colliding raiders
    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      const dist = Math.hypot(e.x - escort.x, e.y - escort.y);
      if (dist <= escort.radius + e.radius) {
        const pushAngle = Math.atan2(e.y - escort.y, e.x - escort.x);
        e.x = escort.x + Math.cos(pushAngle) * (escort.radius + e.radius + 14);
        e.y = escort.y + Math.sin(pushAngle) * (escort.radius + e.radius + 14);
        damageEscort(16);
        if (escort.destroyed) return;
      }
    }

    // Periodic aimed raider shot toward the dirigible to reward active screening
    escort.raiderShotTimer -= dt;
    if (escort.raiderShotTimer <= 0 && world.enemies.length > 0) {
      escort.raiderShotTimer = 2.4;
      let closest = world.enemies[0];
      let bestDist = Infinity;
      for (const e of world.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - escort.x, e.y - escort.y);
        if (d < bestDist) {
          bestDist = d;
          closest = e;
        }
      }
      if (closest && closest.hp > 0) {
        const angle = Math.atan2(escort.y - closest.y, escort.x - closest.x);
        const speed = 215;
        spawnEnemyBullet(
          world,
          closest.x,
          closest.y,
          angle,
          speed,
          6,
          'crimson_orb',
          { damage: 10, accuracy: 0.9, isHeavy: false, isBoss: false },
          5.5
        );
      }
    }
  },

  isBlockingWaveClear() {
    return false;
  },

  getHudInfo(world) {
    const mod = this.spec;
    const escort = world.airshipEscort;
    const pct = escort ? Math.round((escort.hp / Math.max(1, escort.maxHp)) * 100) : 100;
    return {
      id: mod.id,
      name: mod.name,
      shortRule: mod.shortRule,
      lootSummary: mod.lootSummary,
      accentHex: mod.accentHex,
      progressPct: escort?.destroyed ? 0 : pct,
      failed: escort?.destroyed ?? false,
      statusLabel: escort?.destroyed
        ? 'DIRIGIBLE LOST · CLEAR RAIDERS'
        : escort?.playerInSlipstream
          ? `AIRSHIP ${pct}% · SLIPSTREAM`
          : `AIRSHIP HULL ${pct}%`,
    };
  },

  renderUnderLayer(world, ctx) {
    const escort = world.airshipEscort;
    if (!escort) return;

    ctx.save();
    // Sideways cruising wind streaks & cloud wisps (right-to-left)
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

    if (escort.destroyed) {
      ctx.restore();
      return;
    }

    // Slipstream aura ring
    ctx.save();
    ctx.translate(escort.x, escort.y);
    ctx.strokeStyle = escort.playerInSlipstream
      ? 'rgba(52, 211, 153, 0.62)'
      : 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = escort.playerInSlipstream ? 2.4 : 1.5;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, escort.auraRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Brass Postal Dirigible body (facing east / right)
    const flash = escort.hitFlash > 0;
    // Tail fins
    ctx.fillStyle = flash ? '#FEE2E2' : '#92400E';
    ctx.beginPath();
    ctx.moveTo(-34, -10);
    ctx.lineTo(-50, -24);
    ctx.lineTo(-26, -14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-34, 10);
    ctx.lineTo(-50, 24);
    ctx.lineTo(-26, 14);
    ctx.closePath();
    ctx.fill();

    // Main envelope
    const envGrad = ctx.createLinearGradient(0, -26, 0, 26);
    envGrad.addColorStop(0, flash ? '#FFFFFF' : '#FDE68A');
    envGrad.addColorStop(0.5, flash ? '#FCA5A5' : '#D97706');
    envGrad.addColorStop(1, flash ? '#EF4444' : '#78350F');
    ctx.fillStyle = envGrad;
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -4, 44, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Envelope brass ribs
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-38, -4);
    ctx.lineTo(38, -4);
    ctx.stroke();

    // Gondola underneath
    ctx.fillStyle = '#451A03';
    ctx.strokeStyle = '#FCD34D';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-14, 20, 28, 11, 4);
    ctx.fill();
    ctx.stroke();

    // Spinning stern propeller blur
    const propH = 7 + Math.sin(world.totalTime * 48) * 5;
    ctx.strokeStyle = '#FEF9C3';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-47, -propH);
    ctx.lineTo(-47, propH);
    ctx.stroke();

    // Compact hull bar beneath gondola
    const barW = 56;
    const barH = 5;
    const hpFrac = Math.max(0, escort.hp / Math.max(1, escort.maxHp));
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fillRect(-barW / 2, 36, barW, barH);
    ctx.fillStyle = hpFrac > 0.45 ? '#34D399' : hpFrac > 0.2 ? '#FBBF24' : '#F87171';
    ctx.fillRect(-barW / 2, 36, barW * hpFrac, barH);

    ctx.restore();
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
            spawnFloatingText(world, p.x, p.y - 26, '+5 SCRIP · TAILWIND!', '#FDE047', 14);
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
      statusLabel: surging ? `TAILWIND SURGE · ${gates} GATES` : `GATES THREADED: ${gates}`,
    };
  },

  renderUnderLayer(world, ctx) {
    const slalom = world.stormfrontSlalom;
    if (!slalom || slalom.walls.length === 0) return;

    const ab = world.arenaBounds;
    ctx.save();
    for (const wall of slalom.walls) {
      const gateTop = wall.gapY - wall.gapHalfHeight;
      const gateBot = wall.gapY + wall.gapHalfHeight;

      if (!wall.active) {
        const pulse = 0.35 + 0.45 * Math.sin(world.totalTime * 16);
        const edgeX = wall.vx < 0 ? ab.maxX - 10 : ab.minX + 10;
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(edgeX, ab.minY);
        ctx.lineTo(edgeX, gateTop);
        ctx.moveTo(edgeX, gateBot);
        ctx.lineTo(edgeX, ab.maxY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(251, 191, 36, ${Math.min(1, pulse + 0.25)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(edgeX, gateTop);
        ctx.lineTo(edgeX, gateBot);
        ctx.stroke();
        continue;
      }

      const halfW = wall.width * 0.5;
      // Top & bottom electrified storm columns
      ctx.fillStyle = 'rgba(14, 116, 144, 0.36)';
      ctx.fillRect(wall.x - halfW, ab.minY, wall.width, Math.max(0, gateTop - ab.minY));
      ctx.fillRect(wall.x - halfW, gateBot, wall.width, Math.max(0, ab.maxY - gateBot));

      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(wall.x - halfW, ab.minY, wall.width, Math.max(0, gateTop - ab.minY));
      ctx.strokeRect(wall.x - halfW, gateBot, wall.width, Math.max(0, ab.maxY - gateBot));

      // Amber Slalom Gate corridor & twin brass pylons
      ctx.fillStyle = wall.passed
        ? 'rgba(52, 211, 153, 0.16)'
        : 'rgba(251, 191, 36, 0.14)';
      ctx.fillRect(wall.x - halfW * 0.6, gateTop, wall.width * 0.6 * 2, gateBot - gateTop);

      for (const py of [gateTop, gateBot]) {
        ctx.fillStyle = wall.passed ? '#34D399' : '#FBBF24';
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(wall.x, py, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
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
        rival.minibossName = duel.callsign;
        rival.minibossSubtitle = 'Rival Ace Duelist';
        // Trim HP slightly so 1v1 Sky Event duel feels snappy (~25-35s)
        rival.maxHp = Math.round(rival.maxHp * 0.78);
        rival.hp = Math.min(rival.hp, rival.maxHp);
        spawnFloatingText(
          world,
          rival.x,
          rival.y - rival.radius - 16,
          `${duel.callsign.toUpperCase()} CHALLENGES YOU!`,
          '#F9A8D4',
          14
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
