# 0031 — Act 1 Pay and Selling Modules

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.24`
- **Status**: `Accepted`
- **Affected Files**: `src/game/runMap/scripPay.ts`, `src/hooks/useRoguelikeRun.ts`, `src/components/PinnedBarrelDock.tsx`, `src/game/relics/relicHooks.ts`, `src/game/persistence/choiceLog.ts`, `scripts/lib/combatRun.ts`

## Context & Observed Data
- A player entered the Act 1 Bazaar at Ascension 3 with 272 scrip. The whole counter cost 305.
- Simulated pilots entered it with 150 on average and 275 at most. They never skip a crate, which pays more on top.
- A module that no longer fit could only be thrown away.

## Decision
- Act 1 stops before the boss pay half. The boss and Acts 2 and 3 pay as before.
- Skipping a crate pays `20`, not `25` (`35`, not `40`, with Scavenger's Habit).
- Selling replaces jettison wherever the barrel rack is shown: 20% of the module's price, 30% with a `+`. The last module in the barrel stays.
- The flight recorder logs every sale.

## Reasoning & Trade-offs
- The first Bazaar should be a choice of about two things, not most of the counter.
- A module never sells for more than skipping its crate, so taking one just to sell it is no trick (tested).

## Rejected Alternatives
- Act 1 at 65%: the average purse only fell to about 135.
- Selling only at the Bazaar: racks mostly overflow at a draft crate, where jettison would have had to stay.

## Verification & Revisit Triggers
- `run-sim --runs 20`, Ascension 0 and 3 together, before → after: scrip entering the Act 1 Bazaar 150 → 119 on average, 275 → 191 at most; wins 81/160 → 86/160 (noise). Acts 2 and 3 barely move. The pilot neither skips crates nor sells modules, so players will have somewhat more.
- **Revisit Triggers**: players still clear most of the Act 1 counter, or cannot afford anything there.
