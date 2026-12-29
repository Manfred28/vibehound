import { describe, expect, it } from 'vitest';
import { createHeadlessCanvas, installHeadlessBrowserGlobals } from '../../../scripts/lib/headlessEngine';
import { CHILL_MODE_RULES } from '../ascension';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import { getBossPace } from '../engine/flightSky';
import { spawnEnemyBullet } from '../engineState';
import { compileFlatDefenseProfile } from '../flight/defense';
import { CHART_PAGES, getNewcomer } from '../meta/chartPages';
import { createDefaultMetaSave, getLastAltitude, landRun } from '../meta/metaProgression';
import { createStarterBarrel } from '../ordnance/draftPool';
import { migrateMetaSave } from '../persistence/saveMigration';
import { generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter, buildWaveRosterForEncounter } from '../runMap/nodeEncounters';
import type { AscensionLevel, BossKindId, RunNodeType, RunState } from '../types';

installHeadlessBrowserGlobals();

function startFight(
  type: RunNodeType,
  act: 1 | 2 | 3,
  chillMode: boolean,
  boss?: BossKindId
): WinghoundEngine {
  const map = generateRunMap(7, boss ? { [act]: [boss] } : {}, 0);
  const actMap = getActMap(map, act);
  const node = actMap.nodes.find((n) => n.type === type)!;
  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: () => {},
    onGameOver: () => {},
  });
  const defense = compileFlatDefenseProfile('terrier', [], [], []);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, node, 0, 1, chillMode),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], 1),
    defenseProfile: defense,
    relicIds: [],
  });
  return engine;
}

function makeRun(overrides: Partial<RunState> = {}): RunState {
  const map = generateRunMap(11, {}, overrides.ascension ?? 0);
  return {
    runId: 'run_chill_test',
    seed: 11,
    planeId: 'terrier',
    ascension: 0,
    act: 3,
    map,
    currentNodeId: null,
    hull: 90,
    brassScrip: 40,
    barrel: createStarterBarrel('terrier'),
    relicIds: ['aerobatic_reserve'],
    airframeTweaks: [],
    elitesSlain: 2,
    bossesSlain: 3,
    nodesCleared: 12,
    score: 5000,
    totalKills: 90,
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
    elapsedCombatSec: 240,
    ...overrides,
  };
}

describe('Chill Mode', () => {
  it('caps active enemy bullets strictly at CHILL_MODE_RULES.maxEnemyBullets', () => {
    const chill = startFight('skirmish', 1, true);
    const standard = startFight('skirmish', 1, false);

    for (let i = 0; i < 120; i += 1) {
      const spec = { damage: 8, accuracy: 100, isHeavy: false, isBoss: false };
      spawnEnemyBullet(chill.world, 640, 200, Math.PI / 2, 180, 7, 'crimson_orb', spec);
      spawnEnemyBullet(standard.world, 640, 200, Math.PI / 2, 180, 7, 'crimson_orb', spec);
    }

    expect(chill.world.activeEnemyBulletCount).toBe(CHILL_MODE_RULES.maxEnemyBullets);
    expect(standard.world.activeEnemyBulletCount).toBe(120);
  });

  it('makes bosses slightly easier: lower hull, calmer pace, and wider shell spacing', () => {
    const chillBoss = startFight('boss', 1, true, 'boss_zeppelin');
    const stdBoss = startFight('boss', 1, false, 'boss_zeppelin');

    // Step briefly so the boss spawns in wave 1
    for (let i = 0; i < 120; i += 1) {
      chillBoss.step(1 / 60);
      stdBoss.step(1 / 60);
      if (chillBoss.world.enemies.length > 0 && stdBoss.world.enemies.length > 0) break;
    }

    const cUnit = chillBoss.world.enemies.find((e) => e.kind === 'boss_zeppelin')!;
    const sUnit = stdBoss.world.enemies.find((e) => e.kind === 'boss_zeppelin')!;
    expect(cUnit).toBeDefined();
    expect(sUnit).toBeDefined();
    expect(cUnit.maxHp).toBe(Math.round(sUnit.maxHp * CHILL_MODE_RULES.bossHullMult));
    expect(getBossPace(chillBoss.world)).toBeCloseTo(CHILL_MODE_RULES.bossPaceMult, 5);
    expect(getBossPace(stdBoss.world)).toBe(1);

    // Reset bullet pool and verify every N-th boss shell is skipped in Chill Mode
    chillBoss.world.activeEnemyBulletCount = 0;
    chillBoss.world.bossShellCount = 0;
    for (const b of chillBoss.world.enemyBullets) b.active = false;

    const shots = 20;
    for (let i = 0; i < shots; i += 1) {
      spawnEnemyBullet(
        chillBoss.world,
        640,
        200,
        Math.PI / 2,
        180,
        7,
        'boss_diamond',
        { damage: 10, accuracy: 100, isHeavy: false, isBoss: true }
      );
    }
    const expectedSpawned = shots - Math.floor(shots / CHILL_MODE_RULES.skipEveryBossShell);
    expect(chillBoss.world.activeEnemyBulletCount).toBe(expectedSpawned);
  });

  it('never unlocks higher Altitudes when winning in Chill Mode, even after save migration', () => {
    const fresh = createDefaultMetaSave();
    const chillWin = landRun(fresh, makeRun({ ascension: 0, chillMode: true }), { outcome: 'won' });

    expect(chillWin.nextMeta.maxUnlockedAscension).toBe(0);
    expect(chillWin.nextMeta.highestAscensionCleared).toBe(-1);
    expect(chillWin.unlockAwards.some((a) => a.kind === 'altitude')).toBe(false);
    expect(chillWin.nextMeta.postmarks).toBeGreaterThan(0);
    expect(chillWin.nextMeta.runHistory[0]?.chillMode).toBe(true);

    // Reloading through migrateMetaSave must not promote Altitude from a Chill Mode win
    const migrated = migrateMetaSave(chillWin.nextMeta);
    expect(migrated.maxUnlockedAscension).toBe(0);
    expect(migrated.highestAscensionCleared).toBe(-1);

    // Even if a Chill Mode run carried a nonzero ascension, it still counts as Altitude 0
    // with no Altitude Postmark bonus and no Altitude unlock.
    const atAlt2 = {
      ...createDefaultMetaSave(),
      maxUnlockedAscension: 2 as AscensionLevel,
      highestAscensionCleared: 1,
    };
    const chillAlt2 = landRun(atAlt2, makeRun({ ascension: 2, chillMode: true }), { outcome: 'won' });
    expect(chillAlt2.nextMeta.maxUnlockedAscension).toBe(2);
    expect(chillAlt2.nextMeta.highestAscensionCleared).toBe(1);
    expect(chillAlt2.nextMeta.runHistory[0]?.ascension).toBe(0);
    expect(
      chillAlt2.nextMeta.lastLanding?.payout.some((p) => p.label.startsWith('Won at Altitude'))
    ).toBe(false);

    // Standard mode at Altitude 2 unlocks Altitude 3 as usual and awards the Altitude Postmark bonus
    const stdAlt2 = landRun(atAlt2, makeRun({ ascension: 2, chillMode: false }), { outcome: 'won' });
    expect(stdAlt2.nextMeta.maxUnlockedAscension).toBe(3);
    expect(stdAlt2.nextMeta.highestAscensionCleared).toBe(2);
    expect(stdAlt2.nextMeta.runHistory[0]?.ascension).toBe(2);
    expect(
      stdAlt2.nextMeta.lastLanding?.payout.some((p) => p.label === 'Won at Altitude 2')
    ).toBe(true);
  });

  it('forces Altitude 0 on Chill Mode encounters so no Altitude modifiers apply even when unlocked', () => {
    const map = generateRunMap(19, { 1: ['boss_zeppelin'] }, 6);
    const actMap = getActMap(map, 1);
    const skirmishNode = actMap.nodes.find((n) => n.type === 'skirmish')!;
    const bossNode = actMap.nodes.find((n) => n.type === 'boss')!;

    const chillSkirmish = buildCombatEncounter(actMap, skirmishNode, 6, 1, true);
    const alt0Skirmish = buildCombatEncounter(actMap, skirmishNode, 0, 1, false);
    const alt6Skirmish = buildCombatEncounter(actMap, skirmishNode, 6, 1, false);

    expect(chillSkirmish.ascension).toBe(0);
    expect(buildWaveRosterForEncounter(chillSkirmish, 2)).toEqual(
      buildWaveRosterForEncounter(alt0Skirmish, 2)
    );
    expect(buildWaveRosterForEncounter(alt6Skirmish, 2)).not.toEqual(
      buildWaveRosterForEncounter(alt0Skirmish, 2)
    );

    const chillBoss = buildCombatEncounter(actMap, bossNode, 6, 1, true);
    expect(chillBoss.ascension).toBe(0);
  });

  it('slightly lowers regular enemy fire rate via longer shot cooldowns', () => {
    const chill = startFight('skirmish', 1, true);
    const standard = startFight('skirmish', 1, false);

    // Step until wave 1 spawns a regular enemy inside the arena and fires once
    const runUntilFirstReset = (engine: WinghoundEngine): number => {
      let scoutId: number | null = null;
      let seenCooldown = -1;
      for (let i = 0; i < 600; i += 1) {
        engine.step(1 / 60);
        const currentId: number | null = scoutId;
        const scout: (typeof engine.world.enemies)[number] | undefined = engine.world.enemies.find(
          (e) => (currentId === null ? e.kind === 'tabby_scout' : e.id === currentId)
        );
        if (!scout) continue;
        if (scoutId === null) {
          scoutId = scout.id;
          scout.hp = 1e6;
          scout.maxHp = 1e6;
        }
        // Place inside arena (off player's centerline) so it can fire without waiting for entry drift
        scout.x = 320;
        scout.y = 220;
        if (seenCooldown >= 0 && scout.fireCooldown > seenCooldown + 0.5) {
          return scout.fireCooldown;
        }
        seenCooldown = scout.fireCooldown;
      }
      return -1;
    };

    const chillResetCd = runUntilFirstReset(chill);
    const stdResetCd = runUntilFirstReset(standard);
    expect(stdResetCd).toBeGreaterThan(1);
    expect(chillResetCd).toBeCloseTo(stdResetCd * CHILL_MODE_RULES.enemyFireCooldownMult, 2);
  });
});

describe('The chosen altitude', () => {
  it('stays for the next run, whatever plane flew last, up to the highest one unlocked', () => {
    const meta = createDefaultMetaSave();
    expect(getLastAltitude(meta)).toBe(0);
    const flown = { ...meta, maxUnlockedAscension: 4 as const, lastPlaneId: 'swift' as const, ascensionByPlane: { terrier: 1, swift: 3 } as const };
    expect(getLastAltitude(flown)).toBe(3);
    expect(getLastAltitude({ ...flown, maxUnlockedAscension: 2 })).toBe(2);
  });

  it('is not lowered while a new boss waits', () => {
    const meta = { ...createDefaultMetaSave(), maxUnlockedAscension: 3 as const, ascensionByPlane: { terrier: 3 } as const };
    const waker = CHART_PAGES.find((p) => p.wakes)!;
    const waiting = { ...meta, restoredPages: [...meta.restoredPages, waker.id] };
    expect(getNewcomer(waiting)).toBe(waker.wakes);
    expect(getLastAltitude(waiting)).toBe(3);
  });
});
