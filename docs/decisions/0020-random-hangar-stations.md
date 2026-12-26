# 0020 — Random Hangar Stations

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.12`
- **Status**: `Accepted`
- **Affected Files**: `src/game/runMap/hangar.ts`, `src/hooks/useRoguelikeRun.ts`, `src/components/FieldHangarModal.tsx`, `scripts/lib/combatRun.ts`

## Context & Observed Data
- Playtest feedback: slot tune-ups are fun and the right strength, but too easy to get at Hangars.
- Every Hangar offered 3 tune-ups, and 97% of those offers had at least one for a chamber. The best one added about 22–28% estimated DPS, more than most forge upgrades.

## Decision
- Repair is always there. Two of three other stations are drawn at random on each visit: the forge, the trade-in bench and a tune-up station.
- The tune-up station fits a new tune-up only while no chamber has one. After that it moves a fitted tune-up to another chamber; two tune-ups trade places.
- The trade-in bench swaps one module for 1 of up to 3 of the same kind that the plane does not carry. The new module keeps the `+`. Offers are fixed for the visit.
- A station with nothing to do is never drawn (all modules `+`, or nothing to trade for).
- Sky Events still offer 3 tune-ups every time.

## Reasoning & Trade-offs
- Tune-ups keep their strength and become rarer. The trade-in bench fills the gap with a way to fix a build instead of more raw power.
- The forge is no longer guaranteed, so runs get a little harder.
- Airframe tweaks cannot be moved, so owning only those still allows new tune-ups.

## Rejected Alternatives
- Weaker tune-ups: players like their strength.
- At most one chamber tune-up per offer: rarer, but leaves the Hangar emptier.

## Verification & Revisit Triggers
- **Before / After Metrics**: `run-sim --runs 20`, same seeds: 90/120 runs won before, 81/120 after. Fresh chart 54/60 both times. The simulated pilot repairs, forges, fits and moves, but never trades modules in: with trades picked by estimated DPS it won only 70/120, because that estimate is too rough to compare different modules.
- **Revisit Triggers**: the choice log shows the move station or the trade-in bench is rarely taken, or real win rates drop.
