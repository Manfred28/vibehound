# 0055 — Boss Relics Join the Pool

## Metadata
- **Date**: `2026-12-28`
- **Game/Balance Version**: `1.18.48`
- **Status**: `Accepted`; supersedes where boss relics come from in `0023`
- **Affected Files**: `src/game/meta/chartPages.ts`, `src/game/meta/metaProgression.ts`, `src/game/relics/relicOffers.ts`, `src/game/relics/relicCatalog.ts`, `src/hooks/useRoguelikeRun.ts`, `scripts/lib/combatRun.ts`

## Context & Observed Data
- The Act 1 and 2 bosses gave a fixed relic beside the chambers and the retrofit. It was never a choice.
- A new save has one boss per act, so it saw the same boss relics every run.
- The Act 3 boss ends the run, so its relic needed a special ace drop.

## Decision
- Bosses drop no relic. Beating a boss for the first time adds its relic to the pool of every later run, also when that run is lost.
- Aces and Bazaars offer boss relics like any other, for 95 to 110 Scrip.
- Noon Prism needs two of the four elements, or a pool that holds them where there is something else to take.
- The run's end screen announces the unlock. The Relic Cabinet names the boss until it is beaten.

## Reasoning & Trade-offs
- Unlocking by boss keeps the tie to the boss and spreads nine new relics over many runs.
- Players lose up to two free relics a run, and the Sky Chart no longer names a relic to build towards.
- Existing saves already count boss kills, so they need no migration.

## Rejected Alternatives
- All nine in the starting pool: takes it from 13 to 22 at once and makes every other relic rarer.
- Raising boss Scrip to make up for the lost relics: no rank fell by more than the sample can tell.

## Verification & Revisit Triggers
- **Before / After Metrics** (test pilot, 240 runs per rank, all four planes, everything unlocked): rank 0 63% → 57%, rank 3 39% → 36%, rank 5 15% → 15%. Fresh chart 85% → 85% (180 runs). One sample is good to about 6 points either way.
- **After merging `1.18.44`** (160 runs per rank, `1.18.44` alone → with this change): rank 0 66% → 62%, rank 3 44% → 36%, fresh chart 88% → 85% (120 runs). Both samples point the same way, so the drop is probably real, about 5 points.
- **After merging `1.18.47`** (same sizes): rank 0 65% → 65%, rank 3 40% → 36%, fresh chart 88% → 86%. Smaller than before, and within noise.
- **Revisit Triggers**: rank 0 fell by about as much as the sample can tell. If a larger sample or players confirm it, raise boss Scrip (30) first.
