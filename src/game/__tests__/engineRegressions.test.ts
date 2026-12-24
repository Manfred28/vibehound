import { describe, expect, it } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine, WORLD_H, WORLD_W } from '../engine';
import {
  ENEMY_BULLET_RADII,
  MAX_SPAWNS_PER_FRAME,
  spawnEnemyBullet,
  type EnemyUnit,
} from '../engineState';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';
import type { BarrelState } from '../types';

function createTestEngine(moduleIds: Parameters<typeof createModuleItem>[0][], seed = 77) {
  installHeadlessBrowserGlobals();
  const canvas = createHeadlessCanvas();
  const engine = new WinghoundEngine(canvas, {
    onHudUpdate: () => {},
    onVictoryReady: () => {},
    onGameOver: () => {},
  });
  const barrel: BarrelState = {
    ...createStarterBarrel('terrier'),
    slotCount: Math.max(4, moduleIds.length),
    slots: moduleIds.map((id) => createModuleItem(id, true)),
  };
  const defense = compileFlatDefenseProfile('terrier', [], [], [], 0);
  const castPlan = compileBarrelPlan(barrel, [], defense.spreadReductionMult);
  const runMap = generateRunMap(seed);
  const actMap = getActMap(runMap, 1);
  const node = actMap.nodes.find((n) => n.type === 'skirmish') ?? actMap.nodes[0];
  const encounter = buildCombatEncounter(actMap, node, 0);

  engine.setAutoAimEnabled(true);
  engine.setAutoFireEnabled(true);
  engine.startEncounter({
    encounter,
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan,
    defenseProfile: defense,
    relicIds: [],
  });
  return { engine, encounter, defense, castPlan };
}

function makeTargetDummy(id: number, x: number, y: number): EnemyUnit {
  return {
    id,
    kind: 'tabby_scout',
    x,
    y,
    vx: 0,
    vy: 0,
    targetX: x,
    targetY: y,
    radius: 26,
    hp: 1_000_000,
    maxHp: 1_000_000,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level: 1,
    scoreValue: 100,
    fireCooldown: 99,
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: 1,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    isElite: false,
    dropChance: 0,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
  };
}

describe('WinghoundEngine refactor 10239f9 regression suite', () => {
  it('resets spawnsThisFrame each tick so the gun keeps firing well past 140 shots', () => {
    const { engine } = createTestEngine([
      'tri_fan',
      'twin_barrel',
      'rapid_breech',
      'rivet_bolt',
    ]);

    try {
      const w = engine.world;
      // Keep a single immortal target dummy in front of the player so the barrel fires continuously
      w.waveSpawnQueue = [];
      w.enemies = [makeTargetDummy(9001, WORLD_W * 0.5, WORLD_H * 0.3)];
      w.player.x = WORLD_W * 0.5;
      w.player.y = WORLD_H * 0.72;

      let shotsAfterFirstHalf = 0;
      const totalFrames = 480; // 8 seconds @ 60fps
      for (let f = 0; f < totalFrames; f += 1) {
        w.enemies[0].hp = 1_000_000;
        engine.step(1 / 60);
        if (f === Math.floor(totalFrames / 2)) {
          shotsAfterFirstHalf = w.stageShotsByProjectile.rivet ?? 0;
        }
      }

      const totalRivets = w.stageShotsByProjectile.rivet ?? 0;
      expect(shotsAfterFirstHalf).toBeGreaterThan(MAX_SPAWNS_PER_FRAME);
      expect(totalRivets).toBeGreaterThan(shotsAfterFirstHalf + 60);
      expect(w.spawnsThisFrame).toBeLessThan(MAX_SPAWNS_PER_FRAME);
    } finally {
      engine.destroy();
    }
  });

  it('pauses gameplay simulation during hitstopTimer and resumes cleanly when it expires', () => {
    const { engine } = createTestEngine(['rivet_bolt', 'rapid_breech', 'twin_barrel', 'pierce_choke']);

    try {
      const w = engine.world;
      w.waveSpawnQueue = [];
      const dummy = makeTargetDummy(9002, 420, 260);
      dummy.vx = 120;
      w.enemies = [dummy];
      w.player.x = 420;
      w.player.y = 500;
      w.player.invulnTimer = 0;

      // Advance once to settle initial frame
      engine.step(1 / 60);
      const elapsedBefore = w.stageElapsedSec;
      const fireTimerBefore = w.player.fireTimer;
      const enemyXBefore = dummy.x;

      // Trigger a 0.045s hitstop (heavy impact freeze-frame)
      w.hitstopTimer = 0.045;
      engine.step(1 / 60);
      expect(w.hitstopTimer).toBeCloseTo(0.045 - 1 / 60, 4);
      expect(w.stageElapsedSec).toBe(elapsedBefore);
      expect(w.player.fireTimer).toBe(fireTimerBefore);
      expect(dummy.x).toBe(enemyXBefore);

      // Step through remaining hitstop frames and confirm simulation resumes afterward
      engine.step(1 / 60);
      engine.step(1 / 60);
      expect(w.hitstopTimer).toBe(0);

      const elapsedAtResume = w.stageElapsedSec;
      engine.step(1 / 60);
      expect(w.stageElapsedSec).toBeGreaterThan(elapsedAtResume);
    } finally {
      engine.destroy();
    }
  });

  it('preserves exact damage sources through WinghoundEngine and resets all fight totals on next encounter', () => {
    const { engine, encounter, defense, castPlan } = createTestEngine([
      'rivet_bolt',
      'twin_barrel',
      'rapid_breech',
      'pierce_choke',
    ]);

    try {
      const w = engine.world;
      w.waveSpawnQueue = [];
      w.enemies = [makeTargetDummy(9003, 980, 140)];
      w.player.x = WORLD_W * 0.5;
      w.player.y = WORLD_H * 0.72;
      w.player.invulnTimer = 0;
      w.player.shield = 0;

      // 1. Spawn a Calico amber_yarn bullet directly onto the player
      spawnEnemyBullet(
        w,
        w.player.x,
        w.player.y,
        0,
        0,
        ENEMY_BULLET_RADII.amber_yarn,
        'amber_yarn',
        { damage: 14, accuracy: 100, isHeavy: false, isBoss: false },
        2.0,
        undefined,
        undefined,
        false,
        'calico_bomber'
      );

      engine.step(1 / 60);

      expect(w.stageLastDamageSource).toBe('calico_bomber.shot');
      expect(w.stageDamageTakenBySource['calico_bomber.shot']).toBe(14);
      expect(w.stageDamageTakenBySource.enemy).toBeUndefined();
      // Player hull hit must also activate hitstop
      expect(w.hitstopTimer).toBeGreaterThan(0);

      // 2. Start a second encounter and confirm zero carry-over of sources, totals, or hitstop
      engine.startEncounter({
        encounter,
        planeId: 'terrier',
        currentHull: defense.maxHull,
        castPlan,
        defenseProfile: defense,
        relicIds: [],
      });

      expect(w.stageLastDamageSource).toBeNull();
      expect(w.stageDamageTakenBySource).toEqual({});
      expect(w.stageDamageTakenHull).toBe(0);
      expect(w.stageDamageTakenRaw).toBe(0);
      expect(w.stageHitsTaken).toBe(0);
      expect(w.stageDamageByProjectile).toEqual({});
      expect(w.stageShotsByProjectile).toEqual({});
      expect(w.hitstopTimer).toBe(0);
    } finally {
      engine.destroy();
    }
  });
});
