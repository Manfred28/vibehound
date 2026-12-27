# 0045 — Recommended Cards Instead of Guaranteed Fits

- **Date**: 2026-12-27
- **Balance Version**: `1.18.35`
- **Status**: Accepted

## Context
Since [0042](0042-fitting-rerolls.md), every rerolled crate held a card that fits the build, marked "Fits". The owner wants rerolls to stay a gamble, a clearer label, and a way to play without hints.

## Decision
- A rerolled crate has a **50%** chance (`RECOMMENDED_CARD_CHANCE`, `draftPool.ts`) to deal one fitting card and mark it. What counts as fitting is unchanged. Other cards may still fit by luck; they are not marked.
- The seal reads **Recommended**. A card that fuses still reads "Fuses".
- The reroll button no longer promises a fit: "Second look" when free, "New crate" with its price otherwise.
- New setting **Recommended cards** (`recommendedCards`, on by default). Off means rerolls are fully random and no card is marked, including one already on the table.
- Rerolls still leave out the cards of the crate that was swapped away, with the setting on or off.

## Verification
- `draftReroll.test.ts`: over 500 seeded rerolls, 43-57% of the crates that could hold a recommended card do, and no module is in more than 12% of crates. No card is marked when recommendations are off.
- `npm run run-sim`, 40 runs per rank, before / after: Ascension 0 25 / 28 wins, Ascension 3 16 / 17 wins, fresh chart 26 / 26 of 30, no stalls. These differences are within noise.

## Revisit Triggers
- Players stop paying for rerolls, or turn the setting off in large numbers.
