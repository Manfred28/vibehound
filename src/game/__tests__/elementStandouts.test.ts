import { describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import type { EnemyUnit } from '../engineState';
import { applyCorrosiveStatus } from '../ordnance/corrosiveStatus';
import { applyRimeAndShatter } from '../ordnance/cryoStatus';
import { stackDot } from '../ordnance/dotStacking';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type { BarrelState, ModuleArchetypeId } from '../types';
import { createInitialWorldState } from '../world/createWorld';

const compileGuns = (ids: string[]) => {
  const barrel: BarrelState = {
    slotCount: ids.length,
    slots: ids.map((id) => createModuleItem(id.replace('+', '') as ModuleArchetypeId, id.endsWith('+'))),
    reserve: [],
    reserveCapacity: 2,
    enchantments: {},
    retrofits: [],
  };
  return compileBarrelPlan(barrel, []).blocks[0].rootNodes[0];
};

const makeBoss = () =>
  ({ id: 1, x: 500, y: 300, kind: 'boss_rook', radius: 40, hp: 1e6, maxHp: 1e6, armor: 0, armorBrokenTimer: 0, sunderTimer: 0 }) as EnemyUnit;

describe('what each element is known for', () => {
  it('burns add up to a limit, and most guns only keep their strongest', () => {
    expect([stackDot(0, 10, 3), stackDot(10, 10, 3), stackDot(28, 10, 3), stackDot(50, 10, 3)]).toEqual([10, 20, 30, 50]);
    expect([stackDot(10, 10, 1), stackDot(10, 12, 1)]).toEqual([10, 12]);
    expect(compileGuns(['incendiary_flare']).burnStackMax).toBe(6);
    expect(compileGuns(['incendiary_flare+']).burnStackMax).toBe(16);
    expect(compileGuns(['thermal_overpressure+', 'rail_slug']).burnStackMax).toBe(1);
  });

  it('acid only grows once the foe holds full stacks', () => {
    const world = createInitialWorldState();
    const boss = makeBoss();
    const hit = () => applyCorrosiveStatus(world, boss, 100, 3, 0.4, 0, 0, 'vitriol', 0, undefined, 4);
    hit();
    hit();
    const full = boss.corrodedDps!;
    expect(full).toBe(40);
    for (let i = 0; i < 9; i += 1) hit();
    expect(boss.corrodedDps).toBe(160);
  });

  it('On-Shatter fires at full Chill, also between two Frostbounds of a boss', () => {
    const world = createInitialWorldState();
    const boss = makeBoss();
    const link = compileGuns(['hoarfrost_needle', 'on_shatter_trigger', 'rail_slug']).triggers;
    const hit = () => applyRimeAndShatter(world, boss, 10, false, 1, 0, 0, false, 1, 'hoarfrost', 0, link, 0);
    const countShots = () => world.playerBullets.filter((b) => b.active).length;
    boss.frostboundImmunityTimer = 6;
    boss.rimeTimer = 5;
    boss.rimeStacks = 3;
    hit();
    hit();
    expect(boss.rimeStacks).toBe(5);
    expect(countShots()).toBe(0);
    hit();
    expect(countShots()).toBe(1);
  });
});
