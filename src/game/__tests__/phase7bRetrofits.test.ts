import { describe, it, expect } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { hasAcidEnabler, hasFireEnabler, hasFrostEnabler } from '../ordnance/draftPool';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type { BarrelState } from '../types';
import { isRetrofitEligible } from '../upgrades/airframeRetrofits';

function makeBarrel(
  slots: (ReturnType<typeof createModuleItem> | null)[],
  retrofits: BarrelState['retrofits'] = [],
  reserve: ReturnType<typeof createModuleItem>[] = [],
  retrofitSlots: BarrelState['retrofitSlots'] = {}
): BarrelState {
  return {
    slotCount: slots.length,
    slots,
    reserve,
    reserveCapacity: 4,
    enchantments: {},
    retrofits,
    retrofitSlots,
  };
}

describe('Phase 7b Boss Retrofits (Sympathetic Breech, Two-Way Manifold, Wing Rack, Prismatic Chamber)', () => {
  it('Sympathetic Breech inherits prior gun modifiers (full pierce/elements, half damage, no fire rate)', () => {
    const barrel = makeBarrel(
      [
        createModuleItem('heavy_brass'),
        createModuleItem('pierce_choke'),
        createModuleItem('rapid_breech'),
        createModuleItem('rivet_bolt'),
        createModuleItem('on_hit_trigger'),
        createModuleItem('rail_slug'),
      ],
      ['sympathetic_breech']
    );
    const base = makeBarrel(barrel.slots, []);
    const baseRail = compileBarrelPlan(base, []).blocks[0].rootNodes[0].triggers[0].payload;
    const sympRail = compileBarrelPlan(barrel, []).blocks[0].rootNodes[0].triggers[0].payload;

    // Full pierce inherited
    expect(sympRail.pierce).toBeGreaterThan(baseRail.pierce);
    // Half of Heavy Brass (+35%) + Pierce Choke (+15%) -> +25%
    expect(sympRail.damage).toBeCloseTo(baseRail.damage * 1.25, 1);
    // Rapid Breech fire rate NOT inherited
    expect(sympRail.fireIntervalSec).toBeCloseTo(baseRail.fireIntervalSec, 4);
  });

  it('Two-Way Manifold applies trailing modifiers backward at 60% damage and clashes with Master Chamber', () => {
    expect(isRetrofitEligible('two_way_manifold', ['master_chamber'])).toBe(false);
    expect(isRetrofitEligible('master_chamber', ['two_way_manifold'])).toBe(false);

    const barrel = makeBarrel(
      [createModuleItem('rivet_bolt'), createModuleItem('heavy_brass'), null, null],
      ['two_way_manifold']
    );
    const base = makeBarrel(barrel.slots, []);
    const baseRivet = compileBarrelPlan(base, []).blocks[0].rootNodes[0];
    const twoWayPlan = compileBarrelPlan(barrel, []);
    const twoWayRivet = twoWayPlan.blocks[0].rootNodes[0];

    // Heavy Brass (+35%) * 0.6 = +21%
    expect(twoWayRivet.damage).toBeCloseTo(baseRivet.damage * 1.21, 1);
    expect(twoWayPlan.unusedSlotIndices).not.toContain(1);
  });

  it('Wing Rack applies reserve modifiers/multicasts at half strength, full elements, max +1 shot, no Ring Volley', () => {
    const barrel = makeBarrel(
      [createModuleItem('rivet_bolt'), null, null, null],
      ['wing_rack'],
      [
        createModuleItem('heavy_brass'),
        createModuleItem('tri_fan'),
        createModuleItem('ring_volley'),
        createModuleItem('cryo_choke'),
      ]
    );
    const base = makeBarrel(barrel.slots, [], barrel.reserve);
    const baseNode = compileBarrelPlan(base, []).blocks[0].rootNodes[0];
    const rackNode = compileBarrelPlan(barrel, []).blocks[0].rootNodes[0];

    expect(rackNode.count).toBe(baseNode.count + 1); // capped at +1 shot
    expect(rackNode.ringVolley).toBe(false); // Ring Volley ignored
    expect(rackNode.appliesRime).toBeGreaterThan(0); // full element
  });

  it('Prismatic Chamber gives the collared gun every element and unlocks all elemental payoffs in drafts', () => {
    const barrel = makeBarrel(
      [createModuleItem('rivet_bolt'), null, null, null],
      ['prismatic_chamber'],
      [],
      { prismatic_chamber: 0 }
    );
    expect(hasFireEnabler(barrel, [])).toBe(true);
    expect(hasFrostEnabler(barrel)).toBe(true);
    expect(hasAcidEnabler(barrel)).toBe(true);
    const plan = compileBarrelPlan(barrel, []);
    expect(plan.blocks[0].rootNodes[0]).toMatchObject({
      appliesIgnite: true,
      appliesRime: 1,
      appliesAcid: 1,
      appliesCharge: true,
    });
  });
});
