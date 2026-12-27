import type { RunState } from '../types';

/** Scrip for the first and second paid reroll of one crate. The next crate starts at the first price again. */
export const DRAFT_REROLL_COSTS: readonly number[] = [100, 125];

/** What swapping this crate costs: 0 while a free reroll is left, null when the crate can't be swapped again. */
export function getDraftRerollCost(rerollsLeft: number, paidRerolls = 0): number | null {
  if (rerollsLeft > 0) return 0;
  return DRAFT_REROLL_COSTS[paidRerolls] ?? null;
}

/** Spends a free reroll, or the scrip for a paid one. Null if there is no crate to swap or it can't be paid for. */
export function payForDraftReroll(run: RunState): RunState | null {
  const reward = run.pendingReward;
  if (!reward || reward.modulePicked) return null;
  const cost = getDraftRerollCost(run.rerollsLeft, reward.paidRerolls);
  if (cost === null || run.brassScrip < cost) return null;
  if (cost === 0) return { ...run, rerollsLeft: run.rerollsLeft - 1 };
  return {
    ...run,
    brassScrip: run.brassScrip - cost,
    pendingReward: { ...reward, paidRerolls: (reward.paidRerolls ?? 0) + 1 },
  };
}
