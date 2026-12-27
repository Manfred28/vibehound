# 0051 — Recommended Cards Instead of Guaranteed Fits

- **Date**: 2026-12-27
- **Balance Version**: `1.18.41`
- **Status**: Accepted

## Context
Since [0042](0042-fitting-rerolls.md), every rerolled crate held a card that fits the build, marked "Fits". The owner wants rerolls to stay a gamble, a clearer label, and a way to play without hints.

## Decision
- A rerolled crate has a **50%** chance (`RECOMMENDED_CARD_CHANCE`, `draftPool.ts`) to deal one fitting card and mark it. What counts as fitting is unchanged. Other cards may still fit by luck; they are not marked.
- The seal reads **Recommended**. A card that fuses still reads "Fuses".
- The reroll button no longer promises a fit: "Second look" when free, "New crate" with its price otherwise.
- New setting **Recommended label** (`recommendedCards`, on by default). Off only hides the label. The odds stay the same, so no setting affects balance.

## Verification
- `draftReroll.test.ts`: over 500 seeded rerolls, 43-57% of the crates that could hold a recommended card do, and no module is in more than 12% of crates. No card is marked in a roll made without `recommendFit`.
- `npm run run-sim` on the `1.18.34` base, 40 runs per rank, before / after: Ascension 0 25 / 28 wins, Ascension 3 16 / 17 wins, fresh chart 26 / 26 of 30, no stalls. These differences are within noise. It was not repeated on `1.18.40`, where the simulation does not run.

## Revisit Triggers
- Players stop paying for rerolls, or hide the label in large numbers.
