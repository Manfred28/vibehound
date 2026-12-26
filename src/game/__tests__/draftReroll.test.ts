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
