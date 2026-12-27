# 0031 — Lower Pay and Selling Modules

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.24`
- **Status**: `Accepted`
- **Affected Files**: `src/game/runMap/scripPay.ts`, `src/hooks/useRoguelikeRun.ts`, `src/components/PinnedBarrelDock.tsx`, `src/game/relics/relicHooks.ts`, `src/game/persistence/choiceLog.ts`, `scripts/lib/combatRun.ts`

## Context & Observed Data
- A player entered the Act 1 Bazaar at Ascension 3 with 272 scrip. The whole counter cost 305.
- Simulated pilots entered it with 150 on average and 275 at most. They never skip a crate, which pays more on top.
- Acts 2 and 3 were no tighter: about 177 on average and up to 386, for a counter of the same price. The player reported too much there as well.
- A module that no longer fit could only be thrown away.

## Decision
- Clears pay about half in every act: Skirmish 22 → 11, Sky Event 30 → 15 (missed 22 → 11), Ace Elite 45 → 23, Boss 65 → 30. In-fight coins, Intel and Front multipliers and relic bonuses are unchanged.
- Skipping a crate pays `20`, not `25` (`35`, not `40`, with Scavenger's Habit).
- Selling replaces jettison wherever the barrel rack is shown: 20% of the module's price, 30% with a `+`. The last module in the barrel stays.
- The flight recorder logs every sale.

## Reasoning & Trade-offs
- A Bazaar should be a choice of about two things, not most of the counter.
- A module never sells for more than skipping its crate, so taking one just to sell it is no trick (tested).
- Paid crate swaps keep their price, so they are now a rarer treat.

## Rejected Alternatives
- Act 1 pay at 65%: the average purse there only fell to about 135.
- Halving Act 1 only: Acts 2 and 3 stayed as rich as before.
- Selling only at the Bazaar: racks mostly overflow at a draft crate, where jettison would have had to stay.

## Verification & Revisit Triggers
- `run-sim --runs 20`, Ascension 0 and 3 together, before → after: scrip earned per run 571 → 377. Scrip entering a Bazaar, average: Act 1 150 → 119, Act 2 184 → 158, Act 3 168 → 157; most: 275 → 192, 386 → 251, 337 → 299. Wins 81/160 → 91/160 (noise).
- The purses of Acts 2 and 3 fall less than the pay because the pilot now buys fewer new crates. It neither skips crates nor sells modules.
- **Revisit Triggers**: players still clear most of a counter, cannot afford anything there, or stop paying for new crates (`0029`).
