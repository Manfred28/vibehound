import { describe, it, expect } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { describeCounterweightWarning, describeIdleModule } from '../chainReadout';
import { getEligibleDraftArchetypeIds, rollModuleDraftChoices } from '../ordnance/draftPool';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type { BarrelState } from '../types';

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

describe('Phase 5b Link Cards (Counterweight, Y-Pipe, Hand-Me-Down)', () => {
  it('offers link cards only once >= 2 guns are owned and at most 1 per crate', () => {
    const oneGun = makeBarrel([createModuleItem('rivet_bolt'), null, null, null]);
    const eligibleOne = getEligibleDraftArchetypeIds(oneGun, []);
    expect(eligibleOne).not.toContain('counterweight');
    expect(eligibleOne).not.toContain('y_pipe');
    expect(eligibleOne).not.toContain('hand_me_down');

    const twoGuns = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('rail_slug'),
      null,
      null,
    ]);
    const eligibleTwo = getEligibleDraftArchetypeIds(twoGuns, []);
    expect(eligibleTwo).toContain('counterweight');
    expect(eligibleTwo).toContain('y_pipe');
    expect(eligibleTwo).toContain('hand_me_down');

    // Never deals 2 link cards in the same crate
    let seed = 1;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 60; i += 1) {
      const choices = rollModuleDraftChoices({
        barrel: twoGuns,
        relicIds: [],
        pool: ['counterweight', 'y_pipe', 'hand_me_down', 'heavy_brass', 'rapid_breech'],
        rng,
      });
      const linkCount = choices.filter((c) =>
        ['counterweight', 'y_pipe', 'hand_me_down'].includes(c.archetypeId)
      ).length;
      expect(linkCount).toBeLessThanOrEqual(1);
    }
  });

  it('Counterweight doubles prior gun reload and boosts next gun damage (+80% / +120%)', () => {
    const base = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('rail_slug'),
      null,
    ]);
    const withCw = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('counterweight'),
      createModuleItem('rail_slug'),
    ]);
    const basePlan = compileBarrelPlan(base, []);
    const cwPlan = compileBarrelPlan(withCw, []);

    expect(cwPlan.blocks[0].rootNodes[0].fireIntervalSec).toBeCloseTo(
      basePlan.blocks[0].rootNodes[0].fireIntervalSec * 2,
      4
    );
    expect(cwPlan.blocks[0].fireIntervalSec).toBeCloseTo(
      basePlan.blocks[0].fireIntervalSec * 2,
      4
    );
    expect(cwPlan.blocks[0].rootNodes[0].triggers[0].payload.damage).toBeCloseTo(
      basePlan.blocks[0].rootNodes[0].triggers[0].payload.damage * 1.8,
      2
    );
  });

  it('warns when Counterweight shares a gap with a non-recharging trigger', () => {
    const barrel = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('on_crit_trigger'),
      createModuleItem('counterweight'),
      createModuleItem('rail_slug'),
    ]);
    expect(describeCounterweightWarning(barrel, 2)).toBe(
      'On-Crit does not recharge, so this costs damage.'
    );
  });

  it('Y-Pipe splits a trigger across the next two guns and rejoins downstream triggers', () => {
    const barrel = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('y_pipe'),
      createModuleItem('flak_canister'),
      createModuleItem('arc_spark'),
      createModuleItem('on_crit_trigger'),
      createModuleItem('rail_slug'),
    ]);
    const plan = compileBarrelPlan(barrel, []);
    expect(plan.unusedSlotIndices).toEqual([]);
    const root = plan.blocks[0].rootNodes[0];
    expect(root.triggers).toHaveLength(2);
    const flak = root.triggers[0].payload;
    const arc = root.triggers[1].payload;
    expect(flak.archetypeId).toBe('flak_canister');
    expect(arc.archetypeId).toBe('arc_spark');
    // Both fanned guns carry the downstream On-Crit -> Rail trigger and share the same payload node
    expect(flak.triggers).toHaveLength(1);
    expect(arc.triggers).toHaveLength(1);
    expect(flak.triggers[0].payload).toBe(arc.triggers[0].payload);
    expect(flak.triggers[0].payload.archetypeId).toBe('rail_slug');
  });

  it('marks Y-Pipe idle when fewer than two guns follow before the next trigger', () => {
    const barrel = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('y_pipe'),
      createModuleItem('rail_slug'),
    ]);
    const plan = compileBarrelPlan(barrel, []);
    expect(plan.unusedSlotIndices).toContain(2);
    expect(describeIdleModule(plan, barrel, 2)).toBe(
      'Needs a trigger in the gap and two guns after it'
    );
  });

  it('Hand-Me-Down attaches handMeDownBonusPerSpare to the trigger binding', () => {
    const barrel = makeBarrel([
      createModuleItem('pierce_choke'),
      createModuleItem('rivet_bolt'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('hand_me_down', true),
      createModuleItem('rail_slug'),
    ]);
    const plan = compileBarrelPlan(barrel, []);
    expect(plan.unusedSlotIndices).toEqual([]);
    expect(plan.blocks[0].rootNodes[0].triggers[0].handMeDownBonusPerSpare).toBeCloseTo(0.18, 4);
  });
});
