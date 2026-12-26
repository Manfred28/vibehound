import { describe, expect, it } from 'vitest';
import { ALL_STARTER_PLANE_IDS } from '../airframes/starterPlanes';
import { compileBarrelPlan } from '../chainCompiler';
import {
  addOrFuseModuleInBarrel,
  createStarterBarrel,
  expandBarrelSlots,
  getEligibleDraftArchetypeIds,
  getMissingElement,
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

  it('offers a payoff before its element, but only if this run can still find that element', () => {
    const barrel = createStarterBarrel('terrier');
    const eligible = (pool?: Parameters<typeof getEligibleDraftArchetypeIds>[2]) =>
      getEligibleDraftArchetypeIds(barrel, [], pool);
    expect(eligible()).toEqual(expect.arrayContaining(['thermal_overpressure', 'alkahest_catalyst']));
    expect(eligible(['alkahest_catalyst', 'rivet_bolt'])).toEqual(['rivet_bolt']);
    expect(eligible(['alkahest_catalyst', 'vitriol_ampoule'])).toContain('alkahest_catalyst');
    expect(eligible()).toContain('on_shatter_trigger');

    expect(getMissingElement('alkahest_catalyst', barrel, [])).toBe('acid');
    expect(getMissingElement('thermal_overpressure', barrel, ['afterburn_trail'])).toBeNull();
    // Glacial Pincer chills by itself.
    expect(getMissingElement('glacial_pincer', barrel, [])).toBeNull();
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
    expect(fused.barrel.slots[1]?.upgraded).toBe(true);
    expect(fused.barrel.slots[1]?.summary).toBe(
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

  const ids = (b: ReturnType<typeof createStarterBarrel>) =>
    b.slots.map((m) => m?.archetypeId ?? null);

  it('starts every plane with a barrel that has no dead chambers', () => {
    for (const planeId of ALL_STARTER_PLANE_IDS) {
      const plan = compileBarrelPlan(createStarterBarrel(planeId));
      expect(plan.unusedSlotIndices, planeId).toEqual([]);
      expect(plan.unwiredTriggerIndices, planeId).toEqual([]);
    }
  });

  it('seats drafted modifiers and triggers where they are live', () => {
    const starter = createStarterBarrel('terrier');
    const withMod = addOrFuseModuleInBarrel(starter, createModuleItem('pierce_choke', false));
    expect(ids(withMod.barrel)).toEqual(['twin_barrel', 'pierce_choke', 'rivet_bolt', null]);
    expect(withMod.targetSlot).toBe(1);

    const twoGuns = addOrFuseModuleInBarrel(starter, createModuleItem('prism_beam', false)).barrel;
    const withTrigger = addOrFuseModuleInBarrel(
      twoGuns,
      createModuleItem('on_crit_trigger', false)
    ).barrel;
    expect(ids(withTrigger)).toEqual([
      'twin_barrel',
      'rivet_bolt',
      'on_crit_trigger',
      'prism_beam',
    ]);
    expect(compileBarrelPlan(withTrigger).unwiredTriggerIndices).toEqual([]);
  });

  it('keeps the plain append when no better chamber exists or a move would shift an enchantment', () => {
    const starter = createStarterBarrel('terrier');
    const loneTrigger = addOrFuseModuleInBarrel(
      starter,
      createModuleItem('on_hit_trigger', false)
    );
    expect(loneTrigger.targetSlot).toBe(2);

    const looping = { ...starter, retrofits: ['looping_feed' as const] };
    expect(
      addOrFuseModuleInBarrel(looping, createModuleItem('pierce_choke', false)).targetSlot
    ).toBe(2);

    const enchanted = {
      ...starter,
      enchantments: { 1: { id: 'overbored_rifling' } },
    } as unknown as typeof starter;
    expect(
      addOrFuseModuleInBarrel(enchanted, createModuleItem('pierce_choke', false)).targetSlot
    ).toBe(2);
  });

  it('offers triggers from the first gun on', () => {
    expect(getEligibleDraftArchetypeIds(createStarterBarrel('terrier'), [])).toContain(
      'on_hit_trigger'
    );
  });

  it('deals an On-Hit Relay to a player who has two guns and has never linked them', () => {
    const starter = createStarterBarrel('terrier');
    const twoGuns = addOrFuseModuleInBarrel(starter, createModuleItem('flak_canister', false)).barrel;
    const linked = addOrFuseModuleInBarrel(twoGuns, createModuleItem('on_kill_trigger', false)).barrel;
    const rng = createSeededRng(7);
    const share = (barrel: typeof starter, teachTriggers?: boolean) => {
      let hits = 0;
      for (let i = 0; i < 60; i += 1) {
        const crate = rollModuleDraftChoices({ barrel, relicIds: [], teachTriggers, rng });
        expect(crate).toHaveLength(3);
        if (crate.some((m) => m.archetypeId === 'on_hit_trigger')) hits += 1;
      }
      return hits / 60;
    };
    expect(share(twoGuns, true)).toBe(1);
    expect(share(twoGuns)).toBeLessThan(0.5);
    expect(share(starter, true)).toBeLessThan(0.5);
    expect(share(linked, true)).toBeLessThan(0.5);

    const taught = addOrFuseModuleInBarrel(twoGuns, createModuleItem('on_hit_trigger', false)).barrel;
    expect(ids(taught)).toEqual(['twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'flak_canister']);
  });
});
