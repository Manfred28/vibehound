import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import { compileBarrelPlan } from '../chainCompiler';
import { WinghoundEngine } from '../engine';
import type { EnemyUnit } from '../engineState';
import { compileFlatDefenseProfile } from '../flight/defense';
import { createStarterBarrel } from '../ordnance/draftPool';
import { createSeededRng, generateRunMap, getActMap } from '../runMap/mapGenerator';
import { buildCombatEncounter } from '../runMap/nodeEncounters';

const DT = 1 / 60;
const originalRandom = Math.random;

function startBossFight(act: 1 | 2 | 3, bossKind: string, autoFire = false) {
  installHeadlessBrowserGlobals();
  const seed = Array.from({ length: 200 }, (_, i) => i + 1).find(
    (s) => getActMap(generateRunMap(s), act).bossKind === bossKind
  );
  if (seed === undefined) throw new Error(`No seed rolls ${bossKind} in act ${act}`);
  const actMap = getActMap(generateRunMap(seed), act);
  const node = actMap.nodes.find((n) => n.type === 'boss');
  if (!node) throw new Error('Act map has no boss node');

  const engine = new WinghoundEngine(createHeadlessCanvas(), {
    onHudUpdate: () => {},
    onVictoryReady: () => {},
    onGameOver: () => {},
  });
  const defense = compileFlatDefenseProfile('terrier', [], [], [], 0);
  engine.setAutoAimEnabled(true);
  engine.setAutoFireEnabled(autoFire);
  engine.startEncounter({
    encounter: buildCombatEncounter(actMap, node, 0),
    planeId: 'terrier',
    currentHull: defense.maxHull,
    castPlan: compileBarrelPlan(createStarterBarrel('terrier'), [], defense.spreadReductionMult),
    defenseProfile: defense,
    relicIds: [],
  });

  const findBoss = (): EnemyUnit | undefined =>
    engine.world.enemies.find((e) => e.kind === bossKind);
  const step = (seconds: number, eachTick?: () => void) => {
    for (let f = 0; f < Math.round(seconds / DT); f += 1) {
      engine.world.player.hp = defense.maxHull;
      eachTick?.();
      engine.step(DT);
    }
  };
  for (let i = 0; i < 20 && (!findBoss() || engine.world.bossIntroHoldTimer > 0); i += 1) step(0.5);
  const boss = findBoss();
  if (!boss) throw new Error(`${bossKind} never spawned`);
  return { engine, boss, step };
}

describe('Enemy timers', () => {
  beforeEach(() => {
    Math.random = createSeededRng(4242);
  });
  afterEach(() => {
    Math.random = originalRandom;
  });

  it('lets Nyx become vulnerable again after both phase-change setpieces', () => {
    const { engine, boss, step } = startBossFight(3, 'boss_nyx_void', true);

    for (const [phase, hpRatio] of [
      [2, 0.6],
      [3, 0.3],
    ] as const) {
      boss.hp = Math.round(boss.maxHp * hpRatio);
      for (let i = 0; i < 100 && boss.phase < phase; i += 1) step(0.1);
      expect(boss.phase).toBe(phase);
      expect(boss.invulnTimer ?? 0).toBeGreaterThan(0);

      step(6.5);
      expect(boss.invulnTimer).toBe(0);
      expect(boss.phaseSetpieceActive).toBe(false);

      const hpAfterSetpiece = boss.hp;
      step(5);
      expect(boss.hp).toBeLessThan(hpAfterSetpiece);
    }
    engine.destroy();
  });

  it('advances the behaviour clock so a patrolling boss moves', () => {
    const { engine, boss, step } = startBossFight(1, 'boss_zeppelin');
    const clock = boss.stateTimer;
    let minX = boss.x;
    let maxX = boss.x;
    step(5, () => {
      minX = Math.min(minX, boss.x);
      maxX = Math.max(maxX, boss.x);
    });
    // Slightly under 5s: hit-stop frames pause enemies
    expect(boss.stateTimer - clock).toBeGreaterThan(4.5);
    expect(boss.stateTimer - clock).toBeLessThan(5.01);
    expect(maxX - minX).toBeGreaterThan(100);
    engine.destroy();
  });

  it('turns the boss aim axis toward a flanking player', () => {
    const { engine, boss, step } = startBossFight(1, 'boss_zeppelin');
    boss.bossAimAxis = Math.PI / 2;
    step(1, () => {
      engine.world.player.x = boss.x + 400;
      engine.world.player.y = boss.y;
    });
    expect(boss.bossAimAxis).toBeLessThan(Math.PI / 2 - 0.4);
    engine.destroy();
  });

  it('charges a close-quarters pulse when the player hugs a boss', () => {
    const { engine, boss, step } = startBossFight(1, 'boss_zeppelin');
    let charged = false;
    let pulsed = false;
    step(4, () => {
      engine.world.player.x = boss.x;
      engine.world.player.y = boss.y + boss.radius + 20;
      if ((boss.bossCloseQuartersCharge ?? 0) > 0) charged = true;
      if ((boss.bossCloseQuartersTimer ?? 0) < 0) pulsed = true;
    });
    expect(charged).toBe(true);
    expect(pulsed).toBe(true);
    engine.destroy();
  });

  it('pauses the behaviour clock, but not recoil, while a regular enemy is frozen', () => {
    const { engine, boss, step } = startBossFight(1, 'boss_zeppelin');
    const mob: EnemyUnit = {
      ...boss,
      id: 9001,
      kind: 'tabby_scout',
      hp: 100_000,
      maxHp: 100_000,
      stateTimer: 0,
      recoilTimer: 0.2,
      frozenTimer: 5,
    };
    engine.world.enemies.push(mob);
    step(0.5);
    expect(mob.frozenTimer).toBeGreaterThan(0);
    expect(mob.stateTimer).toBe(0);
    expect(mob.recoilTimer).toBe(0);
    engine.destroy();
  });
});
