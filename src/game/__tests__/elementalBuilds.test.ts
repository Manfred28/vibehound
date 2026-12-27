import { describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { createInitialWorldState, rebuildEnemySpatialGrid, type EnemyUnit } from '../engineState';
import { createStarterBarrel } from '../ordnance/draftPool';
import { dealEnemyDamage } from '../ordnance/enemyDamage';
import { createModuleItem } from '../ordnance/moduleCatalog';
import {
  applyChargeStatus,
  applyRimeAndShatter,
  emitCastNode,
  triggerChargeDischarge,
  updatePlayerBullets,
} from '../ordnanceCombat';
import type { ModuleArchetypeId } from '../types';

function makeEnemy(overrides: Partial<EnemyUnit> = {}): EnemyUnit {
  return {
    id: 1,
    kind: 'boss_zeppelin',
    level: 1,
    x: 500,
    y: 260,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: 22,
    hp: 50000,
    maxHp: 50000,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    fireCooldown: 1,
    stateTimer: 0,
    telegraphTimer: 0,
    telegraphAngle: 0,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    phase: 1,
    spiralAngle: 0,
    orbitDir: 1,
    targetX: 500,
    targetY: 260,
    scoreValue: 100,
    dropChance: 0,
    isElite: false,
    ...overrides,
  };
}

function compile(...ids: ModuleArchetypeId[]) {
  const slots = [0, 1, 2, 3].map((i) => (ids[i] ? createModuleItem(ids[i], false) : null));
  return compileBarrelPlan({ ...createStarterBarrel('terrier'), slotCount: 4, slots });
}

const firstNode = (...ids: ModuleArchetypeId[]) => compile(...ids).blocks[0].rootNodes[0];

function damageTaken(enemy: EnemyUnit): number {
  const before = enemy.hp;
  dealEnemyDamage(createInitialWorldState(), enemy, 100);
  return before - enemy.hp;
}

describe('Elemental build identities (decision 0019)', () => {
  it('reserves early Boil and faster acid for Alkahest Catalyst', () => {
    expect(firstNode('vitriol_ampoule')).toMatchObject({
      corrosiveBoilMult: 0,
      corrosiveTickSpeedMult: 0,
    });
    expect(firstNode('alkahest_catalyst', 'vitriol_ampoule')).toMatchObject({
      corrosiveBoilMult: 0.55,
      corrosiveTickSpeedMult: 0.55,
    });
  });

  it('fires the advertised number of Blight Wasps at the advertised bonus', () => {
    const wasp = firstNode('blight_wasp');
    expect(wasp.count * wasp.waspSwarmCount).toBe(1);
    expect(wasp.waspCorrodedBonusPerStack * 5).toBeCloseTo(0.45);
    const plus = compileBarrelPlan({
      ...createStarterBarrel('terrier'),
      slots: [createModuleItem('blight_wasp', true), null, null, null],
    }).blocks[0].rootNodes[0];
    expect(plus.count * plus.waspSwarmCount).toBe(2);
    expect(plus.waspCorrodedBonusPerStack * 5).toBeCloseTo(0.75);
    expect(plus.corrosiveStacksOnHit).toBe(1);
  });

  it('lets Blight Wasp build all 5 Corroded stacks alone, one hit at a time', () => {
    const world = createInitialWorldState();
    const boss = makeEnemy();
    world.enemies.push(boss);
    rebuildEnemySpatialGrid(world);
    const wasp = firstNode('blight_wasp');
    const seen: number[] = [];
    for (let shot = 0; shot < 6; shot += 1) {
      emitCastNode(world, wasp, 400, 260, 0, 1, -1, () => {});
      for (let i = 0; i < 40; i += 1) updatePlayerBullets(world, 1 / 60, () => {});
      seen.push(boss.corrodedStacks ?? 0);
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 5]);
  });

  it('gives lightning a payoff against a lone target', () => {
    expect(firstNode('arc_spark').loneBonusMult).toBeGreaterThan(0);
    expect(firstNode('rivet_bolt').loneBonusMult).toBe(0);

    const world = createInitialWorldState();
    const boss = makeEnemy();
    world.enemies.push(boss);
    applyChargeStatus(world, boss, 3);
    triggerChargeDischarge(world, boss, 100, 'arc', 0, false);
    expect(50000 - boss.hp).toBe(105);
    expect(boss.chargeStacks).toBe(0);
  });

  it('makes Chilled and Frostbound targets Brittle until the Chill expires', () => {
    expect(damageTaken(makeEnemy())).toBe(100);
    expect(damageTaken(makeEnemy({ rimeStacks: 3, rimeTimer: 5 }))).toBe(124);
    expect(damageTaken(makeEnemy({ rimeStacks: 3, rimeTimer: 0 }))).toBe(100);
    expect(damageTaken(makeEnemy({ frostboundTimer: 1 }))).toBe(164);
  });

  it('holds full Chill on a boss that is immune to Frostbound', () => {
    const world = createInitialWorldState();
    const boss = makeEnemy({ frostboundImmunityTimer: 6 });
    world.enemies.push(boss);
    applyRimeAndShatter(world, boss, 20, false, 5, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(boss.frostboundTimer ?? 0).toBe(0);
    expect(boss.rimeStacks).toBe(5);
  });

  it('fires On-Shatter Relay on hits against a Frostbound boss, not an unfrozen one', () => {
    const { triggers } = firstNode('hoarfrost_needle', 'on_shatter_trigger', 'rivet_bolt');
    expect(triggers).toHaveLength(1);
    const shotsFired = (boss: EnemyUnit) => {
      const world = createInitialWorldState();
      world.enemies.push(boss);
      applyRimeAndShatter(world, boss, 20, false, 0, 0, 0, false, 1, 'hoarfrost', 0, triggers, 0);
      return world.playerBullets.filter((b) => b.active).length;
    };
    expect(shotsFired(makeEnemy())).toBe(0);
    expect(shotsFired(makeEnemy({ frostboundTimer: 1 }))).toBe(1);
  });
});
