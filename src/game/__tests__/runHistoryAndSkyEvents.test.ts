import { describe, expect, it, vi } from 'vitest';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createInitialWorldState } from '../world/createWorld';
import { getStageEdgeWeights } from '../engine/spawnDirector';
import { buildRunStats } from '../engine/stageFlow';
import {
  createDefaultMetaSave,
  landRun,
  MAX_RUN_HISTORY,
} from '../meta/metaProgression';
import { migrateMetaSave } from '../persistence/saveMigration';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import {
  buildCombatEncounter,
  buildWaveRosterForEncounter,
} from '../runMap/nodeEncounters';
import type { RunMapNode, RunState } from '../types';
import { WAVE_MODIFIER_HANDLERS, WAVE_MODIFIERS } from '../waveModifiers';

function makeTestRun(overrides: Partial<RunState> = {}): RunState {
  const map = generateRunMap(4242, undefined, 0);
  const barrel = createStarterBarrel('terrier');
  return {
    runId: `run_${Math.random().toString(36).slice(2, 8)}`,
    seed: 4242,
    planeId: 'terrier',
    ascension: 1,
    act: 3,
    map,
    currentNodeId: null,
    hull: 90,
    brassScrip: 120,
    barrel,
    relicIds: ['lucky_aviator_scarf', 'riveted_cowling'],
    airframeTweaks: [],
    elitesSlain: 2,
    bossesSlain: 3,
    nodesCleared: 12,
    score: 9850,
    totalKills: 114,
    elapsedCombatSec: 412.4,
    pendingReward: null,
    activeBazaar: null,
    activeHangarNodeId: null,
    hangarStations: [],
    hangarTuneUpChoices: [],
    hangarTradeOrder: [],
    status: 'victory',
    modulePool: [],
    relicPool: [],
    bonusHull: 0,
    rerollsLeft: 0,
    bossesBeaten: ['boss_zeppelin', 'boss_ignis', 'boss_nyx_void'],
    ...overrides,
  };
}

describe('Run History Ledger persistence', () => {
  it('records finished runs newest-first and caps at MAX_RUN_HISTORY (10)', () => {
    let meta = createDefaultMetaSave();
    for (let i = 1; i <= 12; i += 1) {
      const run = makeTestRun({
        runId: `run_${i}`,
        score: i * 1000,
        elapsedCombatSec: 180 + i,
      });
      meta = landRun(meta, run, { outcome: i % 2 === 0 ? 'won' : 'lost' }, 1000 + i).nextMeta;
    }

    expect(meta.runHistory).toHaveLength(MAX_RUN_HISTORY);
    expect(meta.runHistory[0].id).toBe('run_12');
    expect(meta.runHistory[0].outcome).toBe('won');
    expect(meta.runHistory[0].clearTimeSec).toBe(192);
    expect(meta.runHistory[0].relicIds).toEqual(['lucky_aviator_scarf', 'riveted_cowling']);
    expect(meta.runHistory[0].barrel.filter(Boolean).length).toBeGreaterThan(0);
    expect(meta.runHistory[MAX_RUN_HISTORY - 1].id).toBe('run_3');
  });

  it('does not record a run quit before clearing any node', () => {
    const meta = createDefaultMetaSave();
    const freshRun = makeTestRun({ nodesCleared: 0, status: 'active' });
    const { nextMeta } = landRun(meta, freshRun, { outcome: 'quit' });
    expect(nextMeta.runHistory).toHaveLength(0);
  });

  it('forward-migrates older v2 saves without runHistory to an empty array', () => {
    const legacyV2 = {
      ...createDefaultMetaSave(),
      totalRuns: 5,
      postmarks: 24,
    } as Record<string, unknown>;
    delete legacyV2.runHistory;

    const migrated = migrateMetaSave(legacyV2);
    expect(migrated.totalRuns).toBe(5);
    expect(migrated.postmarks).toBe(24);
    expect(migrated.runHistory).toEqual([]);
  });
});

describe('New Sky Events: Airship Escort, Stormfront Slalom, Rival Ace Duel', () => {
  it('Airship Escort boosts slipstream roll recharge, biases spawns right, and soft-fails when destroyed', () => {
    const world = createInitialWorldState();
    const map = generateRunMap(1001, undefined, 0);
    const actMap = getActMap(map, 1);
    const node: RunMapNode = {
      id: 'a1_r2_c0',
      act: 1,
      row: 2,
      col: 0,
      xNorm: 0.5,
      type: 'sky_event',
      label: 'Sky Event',
      nextIds: [],
      visited: false,
      cleared: false,
      skyEventModifier: 'airship_escort',
    };

    const encounter = buildCombatEncounter(actMap, node, 0);
    world.activeEncounter = encounter;
    world.activeWaveModifier = WAVE_MODIFIERS.airship_escort;

    const ctx = {
      world,
      spawnEnemy: vi.fn(),
      spawnModifierBonusCrate: vi.fn(),
      damagePlayer: vi.fn(),
    };

    WAVE_MODIFIER_HANDLERS.airship_escort.setupWave(ctx, 1);
    expect(world.airshipEscort).not.toBeNull();
    expect(world.airshipEscort!.destroyed).toBe(false);

    // Spawn edge weights bias right/flanks with zero left spawns behind the convoy
    const weights = getStageEdgeWeights(world);
    expect(weights.right).toBeGreaterThan(0.6);
    expect(weights.left).toBe(0);

    // Slipstream aura speeds up Barrel-Roll recharge
    world.player.x = world.airshipEscort!.x + 40;
    world.player.y = world.airshipEscort!.y;
    world.player.dashCharges = 0;
    world.player.maxDashCharges = 1;
    world.player.dashCooldownTimer = 2.0;

    WAVE_MODIFIER_HANDLERS.airship_escort.update(ctx, 0.5);
    expect(world.airshipEscort!.scrollX).toBeGreaterThan(0);
    expect(world.airshipEscort!.playerInSlipstream).toBe(true);
    expect(world.player.dashCooldownTimer).toBeLessThan(2.0);
    expect(buildRunStats(world, 'clear').skyEventCompleted).toBe(true);

    // Destroying the dirigible triggers soft fail (clear still allowed, skyEventCompleted = false)
    world.airshipEscort!.hp = 3;
    world.enemyBullets[0].active = true;
    world.enemyBullets[0].x = world.airshipEscort!.x;
    world.enemyBullets[0].y = world.airshipEscort!.y;
    world.enemyBullets[0].radius = 6;
    WAVE_MODIFIER_HANDLERS.airship_escort.update(ctx, 0.016);

    expect(world.airshipEscort!.destroyed).toBe(true);
    expect(buildRunStats(world, 'clear').skyEventCompleted).toBe(false);
  });

  function startEscort() {
    const world = createInitialWorldState();
    world.activeWaveModifier = WAVE_MODIFIERS.airship_escort;
    world.wave = 1;
    world.totalStageWaves = 2;
    const ctx = { world, spawnEnemy: vi.fn(), spawnModifierBonusCrate: vi.fn(), damagePlayer: vi.fn() };
    const handler = WAVE_MODIFIER_HANDLERS.airship_escort;
    handler.setupWave(ctx, 1);
    const escort = world.airshipEscort!;
    const fly = (sec: number, close: boolean) => {
      for (let t = 0; t < sec; t += 1 / 60) {
        world.player.x = close ? escort.x : escort.x + 600;
        world.player.y = escort.y;
        handler.update(ctx, 1 / 60);
      }
    };
    return { world, escort, fly };
  }

  it('Airship Escort waits for the player, moves beside them, and is won once it leaves the sky', () => {
    const { escort, fly } = startEscort();
    fly(6, false);
    const waitingAt = escort.x;
    fly(4, false);
    expect(escort.x - waitingAt).toBeLessThan(1);
    fly(4, true);
    expect(escort.x - waitingAt).toBeGreaterThan(150);
    expect(escort.delivered).toBe(false);
    fly(25, true);
    expect(escort.delivered).toBe(true);
  });

  it('Airship Escort leaves by itself once the last wave is down', () => {
    const { world, escort, fly } = startEscort();
    world.wave = 2;
    fly(12, false);
    expect(escort.delivered).toBe(true);
  });

  it('Airship Escort takes less damage while guarded and pops no numbers', () => {
    const hitFor = (close: boolean) => {
      const { world, escort, fly } = startEscort();
      fly(3, close);
      const bullet = world.enemyBullets[0];
      Object.assign(bullet, { active: true, x: escort.x, y: escort.y, radius: 6 });
      fly(0.01, close);
      expect(bullet.active).toBe(false);
      expect(world.floatingTexts.some((t) => t.active)).toBe(false);
      return escort.maxHp - escort.hp;
    };
    expect(hitFor(true)).toBeGreaterThan(0);
    expect(hitFor(true)).toBeLessThan(hitFor(false) * 0.5);
  });

  it('Stormfront Slalom awards Scrip, dash refresh, and Tailwind when threading an amber gate', () => {
    const world = createInitialWorldState();
    world.activeWaveModifier = WAVE_MODIFIERS.stormfront_slalom;
    const ctx = {
      world,
      spawnEnemy: vi.fn(),
      spawnModifierBonusCrate: vi.fn(),
      damagePlayer: vi.fn(),
    };

    WAVE_MODIFIER_HANDLERS.stormfront_slalom.setupWave(ctx, 1);
    const slalom = world.stormfrontSlalom!;
    slalom.walls.push({
      x: 500,
      vx: -200,
      width: 46,
      gapY: 360,
      gapHalfHeight: 92,
      telegraphTimer: 0,
      maxTelegraphSec: 1.15,
      active: true,
      passed: false,
      hitIcd: 0,
    });

    world.player.x = 500;
    world.player.y = 360;
    world.player.dashCharges = 0;
    world.player.maxDashCharges = 2;
    world.scripCollectedInEncounter = 0;

    WAVE_MODIFIER_HANDLERS.stormfront_slalom.update(ctx, 0.016);
    expect(slalom.gatesCleared).toBe(1);
    expect(slalom.tailwindTimer).toBeGreaterThan(2);
    expect(world.scripCollectedInEncounter).toBe(5);
    expect(world.player.dashCharges).toBe(1);
    expect(ctx.damagePlayer).not.toHaveBeenCalled();
  });

  it('Rival Ace Duel configures a 1-wave 1v1 miniboss encounter without Ascension strays', () => {
    const map = generateRunMap(2026, undefined, 2);
    const actMap = getActMap(map, 2);
    const node: RunMapNode = {
      id: 'a2_r3_c1',
      act: 2,
      row: 3,
      col: 1,
      xNorm: 0.5,
      type: 'sky_event',
      label: 'Sky Event',
      nextIds: [],
      visited: false,
      cleared: false,
      skyEventModifier: 'rival_ace_duel',
    };

    const enc = buildCombatEncounter(actMap, node, 2);
    expect(enc.totalWaves).toBe(1);
    expect(enc.title).toBe('Rival Ace Duel');

    const roster = buildWaveRosterForEncounter(enc, 1);
    expect(roster).toHaveLength(1);
    expect(roster[0].count).toBe(1);
    expect(roster[0].isMiniboss).toBe(true);
  });

  it('standard Sky Events run for 5 escalating waves while Hold the Line locks 1 relay per wave', () => {
    const map = generateRunMap(3030, undefined, 0);
    const actMap = getActMap(map, 1);
    const holdNode: RunMapNode = {
      id: 'a1_r2_c1',
      act: 1,
      row: 2,
      col: 1,
      xNorm: 0.5,
      type: 'sky_event',
      label: 'Sky Event',
      nextIds: [],
      visited: false,
      cleared: false,
      skyEventModifier: 'hold_the_line',
    };

    const enc = buildCombatEncounter(actMap, holdNode, 0);
    expect(enc.totalWaves).toBe(5);
    expect(enc.title).toBe('Hold the Line');
    expect(buildWaveRosterForEncounter(enc, 4).some((entry) => entry.isElite)).toBe(true);

    const world = createInitialWorldState();
    world.activeEncounter = enc;
    world.activeWaveModifier = WAVE_MODIFIERS.hold_the_line;
    world.wave = 1;
    world.totalStageWaves = enc.totalWaves;
    const ctx = {
      world,
      spawnEnemy: vi.fn(),
      spawnModifierBonusCrate: vi.fn(),
      damagePlayer: vi.fn(),
    };
    const handler = WAVE_MODIFIER_HANDLERS.hold_the_line;
    handler.setupWave(ctx, 1);
    const hz = world.holdZone!;

    // Wave 1 blocks clear until Relay 1/5 locks, and caps at 20% instead of finishing in Wave 1
    expect(handler.isBlockingWaveClear(world)).toBe(true);
    world.player.x = hz.x;
    world.player.y = hz.y;
    for (let i = 0; i < 600; i += 1) {
      handler.update(ctx, 1 / 60);
    }
    expect(hz.completed).toBe(false);
    expect(hz.lockedWave).toBe(1);
    expect(hz.progress).toBeCloseTo(0.2, 2);
    expect(handler.isBlockingWaveClear(world)).toBe(false);

    // Wave 2 shifts the beacon target and re-blocks until Relay 2/5 is locked
    const prevX = hz.x;
    const prevY = hz.y;
    world.wave = 2;
    handler.onWaveStart!(ctx, 2);
    expect(Math.hypot((hz.targetX ?? prevX) - prevX, (hz.targetY ?? prevY) - prevY)).toBeGreaterThan(80);
    expect(handler.isBlockingWaveClear(world)).toBe(true);

    // Finish Waves 2..5
    for (let w = 2; w <= 5; w += 1) {
      world.wave = w;
      if (w > 2) handler.onWaveStart!(ctx, w);
      for (let i = 0; i < 600; i += 1) {
        world.player.x = hz.x;
        world.player.y = hz.y;
        handler.update(ctx, 1 / 60);
      }
      expect(hz.lockedWave).toBe(w);
    }
    expect(hz.completed).toBe(true);
    expect(hz.progress).toBe(1);
    expect(handler.isBlockingWaveClear(world)).toBe(false);
  });
});
