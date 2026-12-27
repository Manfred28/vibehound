import { describe, it, expect } from 'vitest';
import { compileBarrelPlan, computeLinkPowerStats } from '../chainCompiler';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { spendRelayCharge } from '../ordnance/relayCharge';
import type { BarrelState } from '../types';
import { createInitialWorldState } from '../world/createWorld';

function makeBarrel(slots: (ReturnType<typeof createModuleItem> | null)[]): BarrelState {
  return {
    slotCount: slots.length,
    slots,
    reserve: [],
    reserveCapacity: 4,
    enchantments: {},
    retrofits: [],
  };
}

describe('Phase 9 Second Wave Rare Modifiers (Slow Burn, Copy Press, Open Circuit)', () => {
  it('Slow Burn sets slowBurn on the next gun and Ignites when upgraded', () => {
    const base = makeBarrel([createModuleItem('slow_burn'), createModuleItem('rivet_bolt'), null, null]);
    const node = compileBarrelPlan(base, []).blocks[0].rootNodes[0];
    expect(node.slowBurn).toBe(true);
    expect(node.appliesIgnite).toBe(false);

    const up = makeBarrel([createModuleItem('slow_burn', true), createModuleItem('rivet_bolt'), null, null]);
    const upNode = compileBarrelPlan(up, []).blocks[0].rootNodes[0];
    expect(upNode.slowBurn).toBe(true);
    expect(upNode.appliesIgnite).toBe(true);
  });

  it('Copy Press duplicates the modifier/multicast to its left and ignores guns, triggers, or rares', () => {
    const barrel = makeBarrel([
      createModuleItem('heavy_brass'),
      createModuleItem('copy_press'),
      createModuleItem('rivet_bolt'),
      null,
    ]);
    const single = makeBarrel([createModuleItem('heavy_brass'), createModuleItem('rivet_bolt'), null, null]);
    const singleNode = compileBarrelPlan(single, []).blocks[0].rootNodes[0];
    const copiedNode = compileBarrelPlan(barrel, []).blocks[0].rootNodes[0];
    // Heavy Brass (+35%) copied -> +70% (1.70 / 1.35)
    expect(copiedNode.damage).toBeCloseTo(singleNode.damage * (1.7 / 1.35), 1);

    // Next to a gun -> unused
    const afterGun = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('copy_press'),
      createModuleItem('rail_slug'),
      null,
    ]);
    expect(compileBarrelPlan(afterGun, []).unusedSlotIndices).toContain(1);
  });

  it('Open Circuit makes the next On-Hit link ignore recharge at 50% (65% upgraded) power', () => {
    const barrel = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('open_circuit'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('rail_slug'),
    ]);
    const plan = compileBarrelPlan(barrel, []);
    const root = plan.blocks[0].rootNodes[0];
    const binding = root.triggers[0];
    expect(binding.openCircuitPower).toBe(0.5);

    const stats = computeLinkPowerStats(root, binding, 1.0, 1);
    expect(stats.recharges).toBe(false);
    expect(stats.avgPower).toBe(0.5);

    const world = createInitialWorldState();
    // Repeated hits at the exact same timestamp all get 0.5 without decaying
    expect(spendRelayCharge(world, binding)).toBe(0.5);
    expect(spendRelayCharge(world, binding)).toBe(0.5);
  });
});
