import { describe, expect, it } from 'vitest';
import {
  addOrFuseModuleInBarrel,
  createStarterBarrel,
  expandBarrelSlots,
  getEligibleDraftArchetypeIds,
  rollModuleDraftChoices,
} from '../ordnance/draftPool';
import { createModuleItem, MODULE_BLUEPRINTS } from '../ordnance/moduleCatalog';
import { createSeededRng } from '../runMap/mapGenerator';

describe('Draft Safety, Tag-Gated Payoffs, Duplicate Fusion & Slot Expansion', () => {
  it('guarantees Room 1 draft includes at least 1 Projectile and 1 Modifier/Multicast', () => {
    const rng = createSeededRng(42);
    for (let i = 0; i < 40; i += 1) {
      const barrel = createStarterBarrel('terrier');
      const choices = rollModuleDraftChoices({
        barrel,
        relicIds: ['lucky_aviator_scarf'],
        includePack1: true,
        isFirstDraft: true,
        count: 3,
        rng,
      });
      expect(choices).toHaveLength(3);
      expect(choices.some((c) => c.kind === 'projectile')).toBe(true);
      expect(
        choices.some((c) => c.kind === 'modifier' || c.kind === 'multicast')
      ).toBe(true);
    }
  });

  it('gates status payoffs until matching status enablers are owned', () => {
    const barrel = createStarterBarrel('terrier');
    const eligibleBefore = getEligibleDraftArchetypeIds(
      barrel,
      ['lucky_aviator_scarf'],
      true
    );
    expect(eligibleBefore).not.toContain('thermal_overpressure');
    expect(eligibleBefore).not.toContain('on_shatter_trigger');
    expect(eligibleBefore).not.toContain('alkahest_catalyst');

    // Afterburn Trail relic unlocks Fire payoffs
    const eligibleWithFireRelic = getEligibleDraftArchetypeIds(
      barrel,
      ['lucky_aviator_scarf', 'afterburn_trail'],
      true
    );
    expect(eligibleWithFireRelic).toContain('thermal_overpressure');

    // Frost enabler + 2nd projectile unlocks On-Shatter trigger
    const withFrost = addOrFuseModuleInBarrel(
      barrel,
      createModuleItem('hoarfrost_needle', false)
    ).barrel;
    const eligibleWithFrost = getEligibleDraftArchetypeIds(
      withFrost,
      ['lucky_aviator_scarf'],
      true
    );
    expect(eligibleWithFrost).toContain('on_shatter_trigger');
  });

  it('fuses duplicate Base modules into + and respects 2-slot Wing Reserve + 4->6->8 expansion', () => {
    let barrel = createStarterBarrel('terrier');
    expect(barrel.slotCount).toBe(4);

    // Duplicate of starting rivet_bolt fuses into rivet_bolt+
    const fused = addOrFuseModuleInBarrel(
      barrel,
      createModuleItem('rivet_bolt', false)
    );
    expect(fused.result).toBe('fused');
    expect(fused.barrel.slots[0]?.upgraded).toBe(true);
    expect(fused.barrel.slots[0]?.summary).toBe(
      MODULE_BLUEPRINTS.rivet_bolt.upgradedSummary
    );

    // Expand 4 -> 6 -> 8 (capped at 8)
    barrel = expandBarrelSlots(fused.barrel, 2);
    expect(barrel.slotCount).toBe(6);
    barrel = expandBarrelSlots(barrel, 2);
    expect(barrel.slotCount).toBe(8);
    barrel = expandBarrelSlots(barrel, 2);
    expect(barrel.slotCount).toBe(8);
  });
});
