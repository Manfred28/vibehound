import { describe, it, expect } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { createModuleItem } from '../ordnance/moduleCatalog';
import type { BarrelState } from '../types';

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

describe('Phase 7c Boss Retrofits (Double-Stamped, Roll-Dump, Pinball Breech)', () => {
  it('Double-Stamped doubles a modifier/multicast, echoes a gun, and echoes a trigger', () => {
    const modBarrel = makeBarrel(
      [createModuleItem('burst_clock'), createModuleItem('rail_slug'), null, null],
      ['double_stamped'],
      { double_stamped: 0 }
    );
    const modPlan = compileBarrelPlan(modBarrel, []);
    expect(modPlan.blocks[0].rootNodes[0].burstRepeats).toBe(3);

    const gunBarrel = makeBarrel(
      [createModuleItem('rivet_bolt'), null, null, null],
      ['double_stamped'],
      { double_stamped: 0 }
    );
    expect(compileBarrelPlan(gunBarrel, []).blocks[0].rootNodes[0].doubleStampedEcho).toBe(true);

    const trigBarrel = makeBarrel(
      [createModuleItem('rivet_bolt'), createModuleItem('on_hit_trigger'), createModuleItem('rail_slug'), null],
      ['double_stamped'],
      { double_stamped: 1 }
    );
    expect(
      compileBarrelPlan(trigBarrel, []).blocks[0].rootNodes[0].triggers[0].doubleStampedTrigger
    ).toBe(true);
  });

  it('Roll-Dump slows the barrel by 35% and sets hasRollDump on CastPlan', () => {
    const base = makeBarrel([createModuleItem('rivet_bolt'), null, null, null]);
    const dump = makeBarrel([createModuleItem('rivet_bolt'), null, null, null], ['roll_dump']);
    const basePlan = compileBarrelPlan(base, []);
    const dumpPlan = compileBarrelPlan(dump, []);
    expect(dumpPlan.hasRollDump).toBe(true);
    expect(dumpPlan.blocks[0].fireIntervalSec).toBeCloseTo(
      basePlan.blocks[0].fireIntervalSec / 0.65,
      3
    );
  });

  it('Pinball Breech adds +2 bounces, +12° spread, 0.8x speed, and 1.4x flight', () => {
    const base = makeBarrel([createModuleItem('rivet_bolt'), null, null, null]);
    const pinball = makeBarrel([createModuleItem('rivet_bolt'), null, null, null], ['pinball_breech']);
    const bNode = compileBarrelPlan(base, []).blocks[0].rootNodes[0];
    const pPlan = compileBarrelPlan(pinball, []);
    const pNode = pPlan.blocks[0].rootNodes[0];

    expect(pPlan.hasPinballBreech).toBe(true);
    expect(pNode.bounces).toBe(bNode.bounces + 2);
    expect(pNode.spreadDeg).toBeCloseTo(bNode.spreadDeg + 12, 3);
    expect(pNode.speed).toBeCloseTo(bNode.speed * 0.8, 1);
    expect(pNode.lifetimeSec).toBeCloseTo(bNode.lifetimeSec * 1.4, 3);
  });
});
