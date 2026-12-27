# 0042 — Rerolls That Fit Your Build (Phase 4)

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.33`
- **Status**: `Accepted`; the guarantee and the label were replaced by [0051](0051-recommended-cards.md)
- **Affected Files**: `src/game/ordnance/draftPool.ts`, `src/game/types.ts`, `src/hooks/useRoguelikeRun.ts`, `scripts/lib/combatRun.ts`, `src/components/SceneShell.tsx`, `src/components/NodeRewardModal.tsx`, `src/game/__tests__/draftReroll.test.ts`, `src/game/version.ts`

## Context & Observed Data
- Normal crates stay random, so planning a specific build in Act 1 was often left to luck even after spending 100 or 125 Scrip on a reroll.
- Making **rerolled** crates guarantee at least one card that fits the player's current barrel and relics makes rerolls feel purposeful without inflating normal crate power.

## Decision
- Added `isFittingDraftModule(id, barrel, relicIds)` and `guaranteeFit?: boolean` / `excludeIds?: readonly ModuleArchetypeId[]` to `rollModuleDraftChoices` in `src/game/ordnance/draftPool.ts`.
- A module fits if any of the following holds (drawn evenly from all matching candidates, excluding the swapped-away crate):
  1. It is a trigger and the barrel owns more guns than `triggers + 1`.
  2. It is a gun and a trigger is waiting for one (or the barrel has 1 gun and a trigger).
  3. It is an elemental payoff whose element is owned, or an enabler for an owned payoff that waits.
  4. It fuses an owned module to `+`.
  5. It shares `crit_synergy` or `bounce_synergy` with an owned trigger or gun.
  6. It is a link card and the barrel owns at least two guns (Phase 5 hook).
- Wired `guaranteeFit: true` and `excludeIds` into both `rerollRewardModules` (`useRoguelikeRun.ts`) and `scripts/lib/combatRun.ts` for free and paid rerolls; prices remain `100` and `125`.
- Tagged the guaranteed-fit card with `fitsBuild: true` so `ModuleCard` (`SceneShell.tsx`) renders a gold `"Fits"` wax seal (unless it already shows `"Fuses"`), and updated the reroll button in `NodeRewardModal.tsx` to `"New crate, one card fits"`.

## Verification & Revisit Triggers
- `npm run lint`, `npm test` (58 files, 448 tests including the 500-crate fitting & distribution test in `draftReroll.test.ts`), and `npm run build` all pass.
- Across 500 seeded rerolls on realistic drafted barrels, every reroll held a fitting card when one existed, excluded the swapped-away crate, and no single module appeared in more than `12%` of crates.
- `npm run run-sim` (`1.18.33`): 200-run draft invariants pass (`DeadDraft@N3 1.00%`), 0 stalls, `26/30` fresh-chart wins; Ascension 0 win rate `62.5%`, Ascension 3 `35.0%` (within the `<= +4 pt` win-rate ceiling).
- **Revisit Triggers**: re-check the 12% per-module distribution cap when Phase 5 adds link cards to the fit pool.
