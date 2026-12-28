import { describe, expect, it } from 'vitest';
import { describeRunStep } from '../persistence/choiceLog';
import { getDraftRerollCost, payForDraftReroll } from '../runMap/draftReroll';
import type { NodeRewardState, RunState } from '../types';

const crate = (patch: Partial<NodeRewardState> = {}) =>
  ({
    nodeId: 'a1_r0_c0',
    moduleChoices: [],
    modulePicked: false,
    relicClaimed: true,
    tuneUpPicked: true,
    retrofitPicked: true,
    ...patch,
  }) as unknown as NodeRewardState;

const makeRun = (brassScrip: number, rerollsLeft = 0, reward: NodeRewardState | null = crate()) =>
  ({
    runId: 'run_1',
    status: 'active',
    currentNodeId: 'a1_r0_c0',
    brassScrip,
    rerollsLeft,
    pendingReward: reward,
    barrel: { slots: [], reserve: [] },
  }) as unknown as RunState;

describe('Draft rerolls', () => {
  it('charges 100, then 125, then stops for that crate', () => {
    const first = payForDraftReroll(makeRun(500))!;
    expect(first.brassScrip).toBe(400);
    const second = payForDraftReroll(first)!;
    expect(second.brassScrip).toBe(275);
    expect(payForDraftReroll(second)).toBeNull();
    expect(payForDraftReroll({ ...second, pendingReward: crate() })!.brassScrip).toBe(175);
  });

  it('uses free rerolls first, without raising the price', () => {
    const free = payForDraftReroll(makeRun(100, 1))!;
    expect(free).toMatchObject({ brassScrip: 100, rerollsLeft: 0 });
    expect(getDraftRerollCost(free.rerollsLeft, free.pendingReward!.paidRerolls)).toBe(100);
  });

  it('refuses when scrip is short or the crate is settled', () => {
    expect(payForDraftReroll(makeRun(99))).toBeNull();
    expect(payForDraftReroll(makeRun(124, 0, crate({ paidRerolls: 1 })))).toBeNull();
    expect(payForDraftReroll(makeRun(500, 1, crate({ modulePicked: true })))).toBeNull();
    expect(payForDraftReroll(makeRun(500, 1, null))).toBeNull();
  });

  it('logs the price of each reroll', () => {
    const paid = makeRun(500);
    expect(describeRunStep(paid, payForDraftReroll(paid))).toMatchObject([{ kind: 'reroll', prices: [100] }]);
    const free = makeRun(500, 1);
    expect(describeRunStep(free, payForDraftReroll(free))).toMatchObject([{ kind: 'reroll', prices: [0] }]);
  });
});

import {
  addOrFuseModuleInBarrel,
  createStarterBarrel,
  getEligibleDraftArchetypeIds,
  isFittingDraftModule,
  rollModuleDraftChoices,
} from '../ordnance/draftPool';
import { createSeededRng } from '../runMap/mapGenerator';
import type { BarrelState, ModuleArchetypeId, StarterPlaneId } from '../types';

describe('Recommended cards in rerolls', () => {
  it('recommends one fitting card in about half of 500 seeded rerolls, with <= 12% max share per module', () => {
    const rng = createSeededRng(2026);
    const planes: StarterPlaneId[] = ['terrier', 'broadhead', 'swift', 'moth'];

    const seenCounts = new Map<ModuleArchetypeId, number>();
    const totalCrates = 500;
    let couldRecommend = 0;
    let recommended = 0;

    for (let i = 0; i < totalCrates; i += 1) {
      const plane = planes[i % planes.length];
      let barrel: BarrelState = { ...createStarterBarrel(plane), slotCount: 6 };
      barrel.slots = [...barrel.slots, null, null];
      const draftsBefore = 1 + (i % 4);
      for (let d = 0; d < draftsBefore; d += 1) {
        const offer = rollModuleDraftChoices({ barrel, relicIds: [], rng });
        const picked = offer[Math.floor(rng() * offer.length)];
        if (picked) {
          const added = addOrFuseModuleInBarrel(barrel, picked);
          if (added.result !== 'full') barrel = added.barrel;
        }
      }

      const initial = rollModuleDraftChoices({ barrel, relicIds: [], rng });
      const excludeIds = initial.map((m) => m.archetypeId);
      const rerolled = rollModuleDraftChoices({
        barrel,
        relicIds: [],
        recommendFit: true,
        excludeIds,
        rng,
      });

      expect(rerolled).toHaveLength(3);
      // Excludes cards from the swapped-away crate.
      for (const card of rerolled) {
        expect(excludeIds).not.toContain(card.archetypeId);
        seenCounts.set(card.archetypeId, (seenCounts.get(card.archetypeId) ?? 0) + 1);
      }

      const eligibleAfterExclude = getEligibleDraftArchetypeIds(barrel, []).filter(
        (id) => !excludeIds.includes(id)
      );
      const anyFitAvailable = eligibleAfterExclude.some((id) =>
        isFittingDraftModule(id, barrel, [])
      );
      const fitCards = rerolled.filter((c) => c.fitsBuild);
      expect(fitCards.length).toBeLessThanOrEqual(1);
      for (const card of fitCards) {
        expect(isFittingDraftModule(card.archetypeId, barrel, [])).toBe(true);
      }
      if (anyFitAvailable) couldRecommend += 1;
      recommended += fitCards.length;
    }

    expect(couldRecommend).toBeGreaterThan(400);
    expect(recommended / couldRecommend).toBeGreaterThan(0.43);
    expect(recommended / couldRecommend).toBeLessThan(0.57);

    const maxShare = Math.max(...seenCounts.values()) / totalCrates;
    expect(maxShare).toBeLessThanOrEqual(0.12);
    // 500 crates take longer than the default 5 s on a CI runner.
  }, 30_000);

  it('marks no card in a crate that is not a reroll', () => {
    const rng = createSeededRng(7);
    const barrel = createStarterBarrel('terrier');
    for (let i = 0; i < 100; i += 1) {
      const crate = rollModuleDraftChoices({ barrel, relicIds: [], recommendFit: false, rng });
      expect(crate.some((c) => c.fitsBuild)).toBe(false);
    }
  });
});
