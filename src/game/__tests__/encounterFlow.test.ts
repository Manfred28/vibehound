import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { PLAYER_ENTRY_SEC, PLAYER_START_Y } from '../engine/dialogueHold';
import { handleEnemyDeath } from '../engine/enemyDeath';
import type { EngineRuntime } from '../engine/runtime';
import { FLY_OUT_SEC, VICTORY_BEAT_SEC } from '../engine/victoryExit';
import { CROSSWIND_MAX_STRENGTH, WORLD_H } from '../engineState';
import { compileFlatDefenseProfile } from '../flight/defense';
import { MODULE_ROLES } from '../moduleRoles';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { createStarterBarrel } from '../ordnance/draftPool';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';
import { createSpriteAtlas } from '../sprites';
import type { ModuleArchetypeId, RunStats } from '../types';

const DT = 1 / 60;

function launch(
  nodeType: 'boss' | 'sky_event',
  moduleId: ModuleArchetypeId = 'rivet_bolt',
  onBossSpawned: (engine: WinghoundEngine) => void = () => {},
  onVictory: (stats: RunStats) => void = () => {},
  skyEventModifier: 'high_altitude_crosswind' | 'treasure_cat' = 'high_altitude_crosswind'
) {
  installHeadlessBrowserGlobals();
  const actMap = getActMap(generateRunMap(1), 2);
  const node = { ...actMap.nodes[0], type: nodeType, skyEventModifier };
  const engine: WinghoundEngine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: onVictory,
    onGameOver: () => {},
    onBossSpawned: () => onBossSpawned(engine),
  });
  const defense = compileFlatDefenseProfile('terrier', [], [], [], 0);
  const starter = createStarterBarrel('terrier');
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, node, 0),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(
      { ...starter, slots: starter.slots.map((_, i) => (i === 0 ? createModuleItem(moduleId, false) : null)) },
      [],
      defense.spreadReductionMult
    ),
    defenseProfile: defense,
    relicIds: [],
  });
  return engine;
}

describe('Player projectile sprites', () => {
  it('has a baked stamp for the shots of every projectile module', () => {
    installHeadlessBrowserGlobals();
    const atlas = createSpriteAtlas();
    const defense = compileFlatDefenseProfile('terrier', [], [], [], 0);
    const starter = createStarterBarrel('terrier');
    for (const role of Object.values(MODULE_ROLES).filter((r) => r.kind === 'projectile')) {
      const plan = compileBarrelPlan(
        { ...starter, slots: [createModuleItem(role.id as ModuleArchetypeId, false)] },
        [],
        defense.spreadReductionMult
      );
      const type = plan.blocks[0].rootNodes[0].projectileType;
      for (const set of [
        atlas.player,
        atlas.playerOvercharged,
        atlas.playerOutlined,
        atlas.playerOverchargedOutlined,
      ]) {
        expect(set[type], `${role.id} -> ${type}`).toBeDefined();
      }
    }
  });
});

describe('Frame loop', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps scheduling frames after one throws', () => {
    installHeadlessBrowserGlobals();
    let scheduled: FrameRequestCallback | null = null;
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      scheduled = cb;
      return 1;
    });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const engine = launch('boss');
    vi.spyOn(engine as unknown as { render: () => void }, 'render').mockImplementation(() => {
      throw new Error('bad frame');
    });
    for (let i = 1; i <= 3; i += 1) {
      const frame = scheduled as FrameRequestCallback | null;
      scheduled = null;
      expect(frame).not.toBeNull();
      frame?.(performance.now() + i * 16);
    }
    expect(scheduled).not.toBeNull();
    expect(logged).toHaveBeenCalledTimes(1);
  });
});

describe('Blocking boss conversation', () => {
  it('freezes the fight from the first frame, glides the plane in, then resumes', () => {
    const engine = launch('boss', 'rivet_bolt', (e) => e.setDialogueHold(true));
    engine.step(DT);
    const w = engine.world;
    expect(w.enemies).toHaveLength(1);
    expect(w.player.y).toBeGreaterThan(WORLD_H * 0.9);

    const bossY = w.enemies[0].y;
    const elapsed = w.stageElapsedSec;
    for (let t = 0; t < PLAYER_ENTRY_SEC + 3; t += DT) engine.step(DT);
    expect(w.enemies[0].y).toBe(bossY);
    expect(w.stageElapsedSec).toBe(elapsed);
    expect(w.player.y).toBeCloseTo(PLAYER_START_Y);

    engine.setDialogueHold(false);
    engine.step(DT);
    expect(w.stageElapsedSec).toBeGreaterThan(elapsed);
  });

  it('finishes the glide before resuming when the talk is skipped', () => {
    const engine = launch('boss', 'rivet_bolt', (e) => e.setDialogueHold(true));
    engine.step(DT);
    engine.setDialogueHold(false);
    const elapsed = engine.world.stageElapsedSec;
    engine.step(DT);
    expect(engine.world.stageElapsedSec).toBe(elapsed);
    for (let t = 0; t < PLAYER_ENTRY_SEC + 0.1; t += DT) engine.step(DT);
    expect(engine.world.stageElapsedSec).toBeGreaterThan(elapsed);
    expect(engine.world.player.y).toBeCloseTo(PLAYER_START_Y);
  });
});

describe('Leaving a won fight', () => {
  it('sweeps up the last coins, flies out over the top, then ends the fight once', () => {
    const wins: RunStats[] = [];
    let yAtWin = Infinity;
    const engine = launch('sky_event', 'rivet_bolt', undefined, (stats) => {
      wins.push(stats);
      yAtWin = engine.world.player.y;
    });
    const w = engine.world;
    engine.step(DT);
    w.wave = w.totalStageWaves;
    w.waveSpawnQueue = [];
    w.spawnWarnings = [];
    w.enemies = [];
    w.lootDrops = [
      { id: 1, kind: 'scrip_coin', x: 80, y: 80, vx: 0, vy: 0, amount: 3, age: 0, maxAge: 10 } as (typeof w.lootDrops)[number],
    ];
    engine.step(DT);
    expect(w.victoryExitSec).toBeGreaterThan(0);

    const hull = w.player.hp;
    for (let t = 0; t < VICTORY_BEAT_SEC + FLY_OUT_SEC - 0.1; t += DT) engine.step(DT);
    expect(wins).toHaveLength(0);
    expect(w.player.hp).toBe(hull);

    for (let t = 0; t < 0.3; t += DT) engine.step(DT);
    expect(wins).toHaveLength(1);
    expect(wins[0].scripCollected).toBe(3);
    expect(yAtWin).toBeLessThan(0);
  });
});

describe('Gilded Baron', () => {
  it.each([true, false])('shot down: %s. Only then he pays his purse and opens his Bazaar', (caught) => {
    const wins: RunStats[] = [];
    const engine = launch('sky_event', 'rivet_bolt', undefined, (s) => wins.push(s), 'treasure_cat');
    const w = engine.world;
    const baron = () => w.enemies.find((e) => e.kind === 'treasure_cat');
    for (let t = 0; t < 10 && !baron(); t += DT) engine.step(DT);
    expect(baron()).toBeDefined();
    w.lootDrops = [];
    const { rt } = engine as unknown as { rt: EngineRuntime };
    if (caught) handleEnemyDeath(rt, baron()!);
    else baron()!.x = baron()!.treasureDir === 1 ? 1e5 : -1e5;
    engine.step(DT);
    expect(w.treasureTracker?.status).toBe(caught ? 'defeated' : 'escaped');
    w.wave = w.totalStageWaves;
    w.waveSpawnQueue = [];
    w.spawnWarnings = [];
    w.enemies = [];
    for (let t = 0; t < VICTORY_BEAT_SEC + FLY_OUT_SEC + 0.5; t += DT) {
      w.player.hp = w.player.maxHp;
      engine.step(DT);
    }
    expect(wins).toHaveLength(1);
    expect(wins[0].baronDefeated).toBe(caught);
    expect(wins[0].scripCollected).toBe(caught ? 25 : 0);
  });
});

describe('Crosswind', () => {
  it('never pushes harder than its shown strength and dies down before turning', () => {
    const engine = launch('sky_event');
    const w = engine.world;
    let turns = 0;
    let dir = w.crosswindDir;
    let peak = 0;
    for (let t = 0; t < 11; t += DT) {
      w.player.hp = w.player.maxHp;
      const x = w.player.x;
      engine.step(DT);
      peak = Math.max(peak, Math.abs(w.player.x - x) / DT);
      if (w.crosswindDir !== dir) {
        turns += 1;
        dir = w.crosswindDir;
        expect(w.crosswindStrength).toBeLessThan(CROSSWIND_MAX_STRENGTH * 0.1);
      }
    }
    expect(turns).toBe(2);
    expect(peak).toBeGreaterThan(CROSSWIND_MAX_STRENGTH * 0.9);
    expect(peak).toBeLessThanOrEqual(CROSSWIND_MAX_STRENGTH + 0.5);
  });
});
