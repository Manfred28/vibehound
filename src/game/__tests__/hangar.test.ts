import { describe, expect, it } from 'vitest';
import { createStarterBarrel } from '../ordnance/draftPool';
import { ALL_MODULE_ARCHETYPE_IDS, createModuleItem, MODULE_BLUEPRINTS } from '../ordnance/moduleCatalog';
import {
  getTradeInOffers,
  moveTuneUp,
  rollHangarVisit,
  tradeInModule,
} from '../runMap/hangar';
import { createSeededRng } from '../runMap/mapGenerator';
import type { BarrelState, HangarStationId } from '../types';
import { SLOT_ENCHANTMENTS } from '../upgrades/fieldTuneUps';

const { twin_pin_clamp: CLAMP, overbored_rifling: RIFLING } = SLOT_ENCHANTMENTS;
const runWith = (barrel: BarrelState) => ({ barrel, relicIds: [], airframeTweaks: [] });
const bare = createStarterBarrel('terrier');
const tuned: BarrelState = { ...bare, enchantments: { 1: CLAMP } };

describe('Hangar stations', () => {
  const countStations = (barrel: BarrelState, visits = 3000) => {
    const rng = createSeededRng(11);
    const seen: Partial<Record<HangarStationId, number>> = {};
    for (let i = 0; i < visits; i += 1) {
      const visit = rollHangarVisit(runWith(barrel), rng);
      expect(new Set(visit.hangarStations).size).toBe(2);
      expect(visit.hangarTuneUpChoices).toHaveLength(
        visit.hangarStations.includes('tune_up') ? 3 : 0
      );
      for (const s of visit.hangarStations) seen[s] = (seen[s] ?? 0) + 1 / visits;
    }
    return seen;
  };

  it('offers new tune-ups only until a chamber has one, then offers to move it', () => {
    const before = countStations(bare);
    expect(before.move_tune_up).toBeUndefined();
    for (const s of ['forge', 'trade_in', 'tune_up'] as const) {
      expect(before[s]).toBeCloseTo(2 / 3, 1);
    }
    const after = countStations(tuned);
    expect(after.tune_up).toBeUndefined();
    expect(after.move_tune_up).toBeCloseTo(2 / 3, 1);
  });

  it('never draws a forge with nothing left to upgrade', () => {
    const slots = bare.slots.map((m) => m && createModuleItem(m.archetypeId, true));
    expect(countStations({ ...bare, slots }, 200).forge).toBeUndefined();
  });

  it('never draws a trade-in with nothing to swap for', () => {
    const owned = bare.slots.flatMap((m) => (m ? [m.archetypeId] : []));
    const visit = rollHangarVisit({ ...runWith(bare), modulePool: owned });
    expect(visit.hangarStations).toEqual(['forge', 'tune_up']);
  });
});

describe('Trade-in bench', () => {
  it('offers 3 modules of the same kind that the plane does not carry', () => {
    const index = bare.slots.findIndex((m) => m?.kind === 'projectile');
    const offers = getTradeInOffers(runWith(bare), ALL_MODULE_ARCHETYPE_IDS, 'slot', index);
    expect(offers).toHaveLength(3);
    for (const id of offers) {
      expect(MODULE_BLUEPRINTS[id].kind).toBe('projectile');
      expect(bare.slots.some((m) => m?.archetypeId === id)).toBe(false);
    }
  });

  it('swaps in place and keeps the + and the tune-up', () => {
    const slots = [bare.slots[0], createModuleItem('rivet_bolt', true), null, null];
    const next = tradeInModule({ ...tuned, slots }, 'slot', 1, 'flak_canister');
    expect(next.slots[1]).toMatchObject({ archetypeId: 'flak_canister', upgraded: true });
    expect(next.enchantments).toEqual({ 1: CLAMP });
    const reserve = [createModuleItem('rivet_bolt'), createModuleItem('heavy_brass')];
    const swapped = tradeInModule({ ...bare, reserve }, 'reserve', 0, 'flak_canister');
    expect(swapped.reserve.map((m) => m.archetypeId)).toEqual(['flak_canister', 'heavy_brass']);
  });
});

describe('Moving a tune-up', () => {
  it('moves to an empty chamber and trades places with another tune-up', () => {
    expect(moveTuneUp(tuned, 1, 3).enchantments).toEqual({ 3: CLAMP });
    const both = { ...bare, enchantments: { 1: CLAMP, 2: RIFLING } };
    expect(moveTuneUp(both, 1, 2).enchantments).toEqual({ 1: RIFLING, 2: CLAMP });
  });

  it('refuses moves that change nothing', () => {
    expect(moveTuneUp(tuned, 1, 1)).toBe(tuned);
    expect(moveTuneUp(tuned, 0, 2)).toBe(tuned);
    expect(moveTuneUp(tuned, 1, tuned.slotCount)).toBe(tuned);
    const same = { ...bare, enchantments: { 1: CLAMP, 2: CLAMP } };
    expect(moveTuneUp(same, 1, 2)).toBe(same);
  });
});
