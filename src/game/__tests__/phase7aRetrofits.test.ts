import { describe, it, expect } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { moveTuneUp } from '../runMap/hangar';
import type { BarrelState } from '../types';
import { isRetrofitEligible } from '../upgrades/airframeRetrofits';

function makeBarrel(
  slots: (ReturnType<typeof createModuleItem> | null)[],
  retrofits: BarrelState['retrofits'] = [],
  retrofitSlots: BarrelState['retrofitSlots'] = {}
): BarrelState {
  return {
    slotCount: slots.length,
    slots,
    reserve: [],
    reserveCapacity: 4,
    enchantments: {},
    retrofits,
    retrofitSlots,
  };
}

describe('Phase 7a Boss Retrofits (Full Salvo, Forked Trigger, Clockwork Wingman)', () => {
  it('Full Salvo merges alternating chains with longest reload +15% and +20% when triggerless', () => {
    const barrel = makeBarrel(
      [createModuleItem('rivet_bolt'), createModuleItem('rail_slug'), null, null],
      ['full_salvo']
    );
    const base = makeBarrel([createModuleItem('rivet_bolt'), createModuleItem('rail_slug'), null, null]);
    const basePlan = compileBarrelPlan(base, []);
    const salvoPlan = compileBarrelPlan(barrel, []);

    expect(basePlan.blocks).toHaveLength(2);
    expect(salvoPlan.blocks).toHaveLength(1);
    expect(salvoPlan.blocks[0].rootNodes).toHaveLength(2);
    const longest = Math.max(basePlan.blocks[0].fireIntervalSec, basePlan.blocks[1].fireIntervalSec);
    expect(salvoPlan.blocks[0].fireIntervalSec).toBeCloseTo(longest * 1.15, 4);
    expect(salvoPlan.blocks[0].rootNodes[0].damage).toBeCloseTo(
      basePlan.blocks[0].rootNodes[0].damage * 1.2,
      2
    );
  });

  it('Forked Trigger fans out across all guns up to the next trigger and coexists with Y-Pipe', () => {
    const forked = makeBarrel(
      [
        createModuleItem('rivet_bolt'),
        createModuleItem('on_hit_trigger'),
        createModuleItem('flak_canister'),
        createModuleItem('arc_spark'),
        createModuleItem('on_crit_trigger'),
        createModuleItem('rail_slug'),
      ],
      ['forked_trigger']
    );
    const forkedPlan = compileBarrelPlan(forked, []);
    const root = forkedPlan.blocks[0].rootNodes[0];
    expect(root.triggers).toHaveLength(2);
    // Forked Trigger alone: only the last fanned gun carries the next trigger
    expect(root.triggers[0].payload.triggers).toHaveLength(0);
    expect(root.triggers[1].payload.triggers).toHaveLength(1);

    // With Y-Pipe in the same gap: both fanned guns carry the next trigger at 75% (85% for +)
    const both = makeBarrel(
      [
        createModuleItem('rivet_bolt'),
        createModuleItem('on_hit_trigger'),
        createModuleItem('y_pipe', true),
        createModuleItem('flak_canister'),
        createModuleItem('arc_spark'),
        createModuleItem('on_crit_trigger'),
        createModuleItem('rail_slug'),
      ],
      ['forked_trigger']
    );
    const bothPlan = compileBarrelPlan(both, []);
    const bothRoot = bothPlan.blocks[0].rootNodes[0];
    expect(bothRoot.triggers).toHaveLength(2);
    expect(bothRoot.triggers[0].payload.triggers).toHaveLength(1);
    expect(bothRoot.triggers[1].payload.triggers).toHaveLength(1);
  });

  it('Clockwork Wingman moves the chosen chain to an autonomous drone at 80% power, min 0.35s reload', () => {
    const barrel = makeBarrel(
      [createModuleItem('rivet_bolt'), createModuleItem('rail_slug'), null, null],
      ['clockwork_wingman'],
      { clockwork_wingman: 1 }
    );
    const plan = compileBarrelPlan(barrel, []);
    expect(plan.blocks).toHaveLength(1);
    expect(plan.blocks[0].rootNodes[0].archetypeId).toBe('rivet_bolt');
    expect(plan.wingmanNode).toBeDefined();
    expect(plan.wingmanNode?.archetypeId).toBe('rail_slug');
    expect(plan.wingmanNode!.fireIntervalSec).toBeGreaterThanOrEqual(0.35);
  });

  it('enforces eligibility rules and moves gold collars in Hangar moveTuneUp', () => {
    const oneChain = makeBarrel([createModuleItem('rivet_bolt'), null, null, null]);
    expect(isRetrofitEligible('full_salvo', [], oneChain)).toBe(false);
    expect(isRetrofitEligible('clockwork_wingman', [], oneChain)).toBe(false);
    expect(isRetrofitEligible('forked_trigger', [], oneChain)).toBe(false);

    const collared = makeBarrel(
      [createModuleItem('rivet_bolt'), createModuleItem('rail_slug'), null, null],
      ['clockwork_wingman'],
      { clockwork_wingman: 1 }
    );
    const moved = moveTuneUp(collared, 1, 0);
    expect(moved.retrofitSlots?.clockwork_wingman).toBe(0);
  });
});
