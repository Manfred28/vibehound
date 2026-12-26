import { beforeEach, describe, expect, it } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { clearWorldPools, createInitialWorldState, type EngineWorldState } from '../engineState';
import { createStarterBarrel } from '../ordnance/draftPool';
import { fireTriggerPayload } from '../ordnance/emitCast';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { RELAY_MIN_POWER, relayRechargeSec } from '../ordnance/relayCharge';
import type { BarrelState, ModuleArchetypeId, TriggerBinding } from '../types';

function linkedBy(trigger: ModuleArchetypeId, ...before: ModuleArchetypeId[]) {
  const slots = [...before, 'rivet_bolt', trigger, 'rail_slug'].map((id) => createModuleItem(id as ModuleArchetypeId, false));
  const barrel: BarrelState = {
    ...createStarterBarrel('terrier'),
    slotCount: 6,
    slots,
    enchantments: {},
    retrofits: [],
  };
  const plan = compileBarrelPlan(barrel);
  return { plan, trig: plan.blocks[0].rootNodes[0].triggers[0] };
}

describe('On-Hit and On-Expire relay charge', () => {
  let world: EngineWorldState;
  beforeEach(() => {
    world = createInitialWorldState();
  });

  /** Fires the link once and returns the payload bullet's damage and looks. */
  function hit(trig: TriggerBinding) {
    for (const b of world.playerBullets) b.active = false;
    world.spawnsThisFrame = 0;
    fireTriggerPayload(world, trig, 300, 300, 0, -1, () => {});
    const shot = world.playerBullets.find((b) => b.active)!;
    return { damage: shot.damage, visualPower: shot.visualPower };
  }

  it.each(['on_hit_trigger', 'on_expire_trigger'] as const)('%s fires every time, at the power recharged since the last one', (id) => {
    const { trig } = linkedBy(id);
    const recharge = relayRechargeSec(trig.payload.fireIntervalSec);
    const full = hit(trig);
    expect(full).toEqual({ damage: Math.round(trig.payload.damage), visualPower: 1 });

    expect(hit(trig).visualPower).toBe(RELAY_MIN_POWER);

    world.totalTime += recharge / 2;
    const half = hit(trig);
    expect(half.visualPower).toBeCloseTo(0.5);
    expect(half.damage).toBe(Math.round(trig.payload.damage * 0.5));

    world.totalTime += recharge * 5;
    expect(hit(trig)).toEqual(full);
  });

  it('leaves On-Crit and On-Kill links at full power', () => {
    for (const id of ['on_crit_trigger', 'on_kill_trigger'] as const) {
      const { trig } = linkedBy(id);
      hit(trig);
      expect(hit(trig).visualPower).toBe(1);
    }
  });

  it('starts every fight fully charged', () => {
    const { trig } = linkedBy('on_hit_trigger');
    hit(trig);
    clearWorldPools(world);
    expect(hit(trig).visualPower).toBe(1);
  });

  it.each(['on_hit_trigger', 'on_expire_trigger'] as const)('estimates that a faster carrier no longer multiplies an %s payload', (id) => {
    const slow = linkedBy(id);
    const fast = linkedBy(id, 'rapid_breech');
    const root = (p: typeof slow) => p.plan.blocks[0];
    const carrierGain = root(slow).fireIntervalSec / root(fast).fireIntervalSec;
    expect(carrierGain).toBeGreaterThan(1.2);
    expect(fast.plan.estimatedDps).toBeGreaterThan(slow.plan.estimatedDps);
    expect(fast.plan.estimatedDps / slow.plan.estimatedDps).toBeLessThan(carrierGain);
  });
});
