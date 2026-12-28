import { describe, it, expect } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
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

describe('Phase 5c Link Cards (Funnel, Crossfeed, Chain Letter, Alternator)', () => {
  it('Funnel reduces prior gun to 1 shot and transfers +25%/+35% per dropped shot to next gun', () => {
    const base = makeBarrel([
      createModuleItem('flak_canister'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('rail_slug'),
    ]);
    const withFunnel = makeBarrel([
      createModuleItem('flak_canister'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('funnel'),
      createModuleItem('rail_slug'),
    ]);
    const basePlan = compileBarrelPlan(base, []);
    const funnelPlan = compileBarrelPlan(withFunnel, []);

    const dropped = basePlan.blocks[0].rootNodes[0].count - 1;
    expect(dropped).toBeGreaterThan(0);
    expect(funnelPlan.blocks[0].rootNodes[0].count).toBe(1);
    const expectedMult = 1 + Math.min(2.0, dropped * 0.25);
    expect(funnelPlan.blocks[0].rootNodes[0].triggers[0].payload.damage).toBeCloseTo(
      basePlan.blocks[0].rootNodes[0].triggers[0].payload.damage * expectedMult,
      2
    );
  });

  it('Crossfeed shares elements forward (and both ways when upgraded, capped at 4 stacks)', () => {
    const base = makeBarrel([
      createModuleItem('incendiary_flare'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('crossfeed'),
      createModuleItem('hoarfrost_needle'),
    ]);
    const plan = compileBarrelPlan(base, []);
    const carrier = plan.blocks[0].rootNodes[0];
    const payload = carrier.triggers[0].payload;
    expect(payload.appliesIgnite).toBe(true);
    expect(carrier.appliesRime).toBe(0);

    const upgraded = makeBarrel([
      createModuleItem('incendiary_flare'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('crossfeed', true),
      createModuleItem('hoarfrost_needle'),
    ]);
    const upPlan = compileBarrelPlan(upgraded, []);
    expect(upPlan.blocks[0].rootNodes[0].appliesRime).toBeGreaterThan(0);
    expect(upPlan.blocks[0].rootNodes[0].triggers[0].payload.appliesIgnite).toBe(true);
  });

  it('Chain Letter adds +50%/+65% per preceding trigger additively with other damage mods', () => {
    const barrel = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('flak_canister'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('chain_letter'),
      createModuleItem('rail_slug'),
    ]);
    const baseBarrel = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('flak_canister'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('rail_slug'),
    ]);
    const basePlan = compileBarrelPlan(baseBarrel, []);
    const clPlan = compileBarrelPlan(barrel, []);
    const baseRail = basePlan.blocks[0].rootNodes[0].triggers[0].payload.triggers[0].payload;
    const clRail = clPlan.blocks[0].rootNodes[0].triggers[0].payload.triggers[0].payload;
    // Depth 2 -> +100% additive damage (2.0x with no other damageBonus)
    expect(clRail.damage).toBeCloseTo(baseRail.damage * 2.0, 2);
  });

  it('Alternator shares max reload across two alternating blocks and rejoins a downstream trigger', () => {
    const barrel = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('alternator'),
      createModuleItem('flak_canister'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('rail_slug'),
    ]);
    const plan = compileBarrelPlan(barrel, []);
    expect(plan.blocks).toHaveLength(2);
    expect(plan.blocks[0].fireIntervalSec).toBeCloseTo(plan.blocks[1].fireIntervalSec, 4);
    expect(plan.blocks[0].alternatorStepBonus).toBeCloseTo(0.08, 4);
    expect(plan.blocks[1].alternatorMaxBonus).toBeCloseTo(0.4, 4);
    // Downstream On-Hit -> Rail listens to BOTH Rivet and Flak and shares one payload node
    expect(plan.blocks[0].rootNodes[0].triggers).toHaveLength(1);
    expect(plan.blocks[1].rootNodes[0].triggers).toHaveLength(1);
    expect(plan.blocks[0].rootNodes[0].triggers[0].payload).toBe(
      plan.blocks[1].rootNodes[0].triggers[0].payload
    );
  });
});
