import { describe, expect, it } from 'vitest';
import { createInitialWorldState } from '../engineState';
import {
  BASE_DASH_DURATION_SEC,
  tickBarrelRoll,
  tryStartBarrelRoll,
} from '../flight/barrelRoll';
import { compileFlatDefenseProfile, POST_HIT_INVULN_SEC } from '../flight/defense';

describe('Barrel-Roll & Flat Brotato Defense', () => {
  it('compiles exact starter plane flat Hull and dash profiles', () => {
    const terrier = compileFlatDefenseProfile('terrier', ['lucky_aviator_scarf'], [], []);
    expect(terrier.maxHull).toBe(100);
    expect(terrier.dashCharges).toBe(1);
    expect(terrier.heavyRoll).toBe(false);

    const broadhead = compileFlatDefenseProfile('broadhead', ['riveted_cowling'], [], []);
    expect(broadhead.maxHull).toBe(120);
    expect(broadhead.startShield).toBe(12);
    expect(broadhead.dashCooldownSec).toBeCloseTo(1.5, 2);
    expect(broadhead.heavyRoll).toBe(true);

    const swift = compileFlatDefenseProfile('swift', ['slipstream_coil'], [], []);
    expect(swift.maxHull).toBe(80);
    expect(swift.dashCharges).toBe(2);

    const moth = compileFlatDefenseProfile('moth', ['alchemical_condenser'], [], []);
    expect(moth.maxHull).toBe(95);
    expect(moth.dashCharges).toBe(1);

    const dachshund = compileFlatDefenseProfile('dachshund', ['twin_mainspring'], [], []);
    expect(dachshund.maxHull).toBe(110);
    expect(dachshund.dashCharges).toBe(1);
  });

  it('applies Brass Bulkhead, Gilded Plating, Aerobatic Reserve, and Quick Wings cleanly', () => {
    const def = compileFlatDefenseProfile(
      'terrier',
      ['brass_bulkhead', 'gilded_plating', 'aerobatic_reserve'],
      ['reinforced_bulkhead', 'trimmed_ailerons'],
      []
    );
    expect(def.maxHull).toBe(140); // 100 + 25 + 15
    expect(def.startShield).toBe(15);
    expect(def.flatDamageReduction).toBe(3);
    expect(def.dashCharges).toBe(2);
    expect(def.dashCooldownSec).toBeCloseTo(0.75, 2);
    expect(POST_HIT_INVULN_SEC).toBeCloseTo(0.55, 2);
  });

  it('spends a Barrel-Roll charge, grants i-frames, and recharges smoothly', () => {
    const world = createInitialWorldState();
    world.defenseProfile = compileFlatDefenseProfile('terrier', [], [], []);
    world.player.dashCharges = 1;
    world.player.maxDashCharges = 1;
    world.player.dashDuration = BASE_DASH_DURATION_SEC;

    const started = tryStartBarrelRoll(world, { moveX: 1, moveY: 0, pressedDash: true });
    expect(started).toBe(true);
    expect(world.player.dashCharges).toBe(0);
    expect(world.player.dashTimer).toBeCloseTo(BASE_DASH_DURATION_SEC, 2);
    expect(world.dashesUsed).toBe(1);

    // Cannot double-dash with 0 charges
    expect(tryStartBarrelRoll(world, { moveX: 1, moveY: 0, pressedDash: true })).toBe(false);

    // Step past dash duration & cooldown
    for (let i = 0; i < 80; i += 1) {
      tickBarrelRoll(world, 1 / 60);
    }
    expect(world.player.dashTimer).toBe(0);
    expect(world.player.dashCharges).toBe(1);
  });
});
