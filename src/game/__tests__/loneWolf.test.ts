import { describe, it, expect } from 'vitest';
import { compileBarrelPlan } from '../chainCompiler';
import { createModuleItem } from '../ordnance/moduleCatalog';
import { isRelicUsable } from '../relics/relicOffers';
import type { BarrelState } from '../types';

function makeBarrel(
  slots: (ReturnType<typeof createModuleItem> | null)[],
  reserve: ReturnType<typeof createModuleItem>[] = []
): BarrelState {
  return {
    slotCount: slots.length,
    slots,
    reserve,
    reserveCapacity: 4,
    enchantments: {},
    retrofits: [],
  };
}

describe('Lone Wolf relic', () => {
  it('is usable only with exactly one gun in the barrel and a modifier/multicast before it', () => {
    const oneGunWithMod = makeBarrel([
      createModuleItem('heavy_brass'),
      createModuleItem('rivet_bolt'),
      null,
      null,
    ]);
    expect(isRelicUsable('lone_wolf', oneGunWithMod, [])).toBe(true);

    // Reserve guns do not count against Lone Wolf.
    const withReserveGun = makeBarrel(
      [createModuleItem('heavy_brass'), createModuleItem('rivet_bolt'), null, null],
      [createModuleItem('rail_slug')]
    );
    expect(isRelicUsable('lone_wolf', withReserveGun, [])).toBe(true);

    // Two guns in the active barrel disables it.
    const twoGuns = makeBarrel([
      createModuleItem('heavy_brass'),
      createModuleItem('rivet_bolt'),
      createModuleItem('rail_slug'),
      null,
    ]);
    expect(isRelicUsable('lone_wolf', twoGuns, [])).toBe(false);

    // Modifier after the gun (nothing before it) is not usable.
    const modAfter = makeBarrel([
      createModuleItem('rivet_bolt'),
      createModuleItem('heavy_brass'),
      null,
      null,
    ]);
    expect(isRelicUsable('lone_wolf', modAfter, [])).toBe(false);
  });

  it('doubles the nearest filled modifier/multicast before the lone gun and reports doubledSlotIndex', () => {
    const barrel = makeBarrel([
      createModuleItem('rapid_breech'),
      createModuleItem('heavy_brass'),
      null,
      createModuleItem('rivet_bolt'),
    ]);
    const base = compileBarrelPlan(barrel, []);
    const boosted = compileBarrelPlan(barrel, ['lone_wolf']);

    expect(base.doubledSlotIndex).toBeUndefined();
    expect(boosted.doubledSlotIndex).toBe(1);

    const baseNode = base.blocks[0].rootNodes[0];
    const boostedNode = boosted.blocks[0].rootNodes[0];
    // Heavy Brass gives +35% damage bonus; +50% again -> +52.5% (vs base 1.35 -> 1.525).
    expect(boostedNode.damage).toBeCloseTo(baseNode.damage * (1.525 / 1.35), 1);
    // Rapid Breech at slot 0 is NOT boosted (only nearest filled before the gun).
    expect(boostedNode.fireIntervalSec).toBeCloseTo(baseNode.fireIntervalSec, 4);
  });

  it('applies Burst Clock repeats half again (2 -> 3, + 3 -> 4) with half penalty', () => {
    const baseBarrel = makeBarrel([
      createModuleItem('burst_clock'),
      createModuleItem('rail_slug'),
      null,
      null,
    ]);
    const normal = compileBarrelPlan(baseBarrel, []);
    const wolf = compileBarrelPlan(baseBarrel, ['lone_wolf']);

    expect(normal.blocks[0].rootNodes[0].burstRepeats).toBe(2);
    expect(wolf.blocks[0].rootNodes[0].burstRepeats).toBe(3);
    // Burst Clock base has 0.82x damageMult; half again -> 0.82^1.5
    expect(wolf.blocks[0].rootNodes[0].damage).toBeCloseTo(
      normal.blocks[0].rootNodes[0].damage * Math.sqrt(0.82),
      1
    );

    const upBarrel = makeBarrel([
      createModuleItem('burst_clock', true),
      createModuleItem('rail_slug'),
      null,
      null,
    ]);
    const normalUp = compileBarrelPlan(upBarrel, []);
    const wolfUp = compileBarrelPlan(upBarrel, ['lone_wolf']);

    expect(normalUp.blocks[0].rootNodes[0].burstRepeats).toBe(3);
    expect(wolfUp.blocks[0].rootNodes[0].burstRepeats).toBe(4);
    // Burst Clock+ has 0.72x damageMult.
    expect(wolfUp.blocks[0].rootNodes[0].damage).toBeCloseTo(
      normalUp.blocks[0].rootNodes[0].damage * Math.sqrt(0.72),
      1
    );
  });

  it('does nothing when the barrel has two guns, even if a reserve gun is absent', () => {
    const barrel = makeBarrel([
      createModuleItem('heavy_brass'),
      createModuleItem('rivet_bolt'),
      createModuleItem('on_hit_trigger'),
      createModuleItem('rail_slug'),
    ]);
    const normal = compileBarrelPlan(barrel, []);
    const wolf = compileBarrelPlan(barrel, ['lone_wolf']);

    expect(wolf.doubledSlotIndex).toBeUndefined();
    expect(wolf.blocks[0].rootNodes[0].damage).toBe(normal.blocks[0].rootNodes[0].damage);
  });
});
