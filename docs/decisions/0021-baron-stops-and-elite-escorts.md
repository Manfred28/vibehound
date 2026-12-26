# 0021 — Baron Stops, Elite Escorts & Hidden Events

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.14`
- **Status**: `Accepted`
- **Affected Files**: `src/game/runMap/mapGenerator.ts`, `src/game/runMap/nodeEncounters.ts`, `src/game/runMap/routeFeatures.ts`, `src/game/upgrades/fieldTuneUps.ts`, `src/game/flight/defense.ts`, `src/hooks/useRoguelikeRun.ts`, `src/components/RunMapScreen.tsx`, `scripts/lib/combatRun.ts`

## Context & Observed Data
- Playtest feedback: Tightened Choke feels too strong, events were better as a surprise, the skirmish with an upgraded module is far too good, and free Bazaars are too much next to the Baron who has to be caught.
- The old Armored Escort cost the test pilot barely more hull than a plain skirmish: 18 against 12 in Act 1, 22 against 21 in Act 2 (same barrel and maps, 40 fights each).
- Tightened Choke did not make the test pilot measurably faster, even stacked three times (16 fights per setup, flak and rivet barrels). The pilot is no proof for human play at long range. The tweak could be taken without limit, and it covers the whole barrel.

## Decision
- **Baron**: every Bazaar on the chart is now a visible fight with the Gilded Baron. Clearing it gives a module draft; shooting him down also opens his Bazaar. It gives no tune-up. He no longer hides among Sky Events.
- **Sky Events**: the chart says "Sky Event" and the usual reward, never which event it is.
- **Armored Escort**: all 7 cats are Elites, and the 15% Scrip bonus is gone.
- **Tightened Choke**: 10% instead of 20%, and only once per run.

## Reasoning & Trade-offs
- The map node keeps its type `bazaar`, so saved runs work without a migration. A saved Sky Event that already rolled the Baron still plays as before.
- The Armored Escort is now about as hard as an Ace Elite (hull lost 31 / 60 / 67 against 33 / 46 / 69 in Acts 1 / 2 / 3). It pays less, but the `+` module is certain.
- Ascension 3 still says which skirmish has bad weather. That is a warning, not an event.

## Rejected Alternatives
- An escort of 6 Elites: hardly harder than before in Acts 1 and 3 (20 / 35 / 48).
- A tune-up for the Baron as well: module, tune-up and shop at one visible stop would beat every other stop.
- Keeping Choke at 20%: the pilot did not benefit from it, but players feel it is too strong, and that weighs more than a pilot that does not test long range.

## Verification & Revisit Triggers
- **Before / After Metrics**: `run-sim --runs 20`: Ascension 0 37/60 before, 42/60 after; Ascension 3 30/60 before, 25/60 after; fresh chart 52/60 before, 53/60 after. The maps and the pilot's route choices changed too, so these differences are within noise.
- The test pilot caught the Baron in 60 of 63 fights during real runs.
- **Revisit Triggers**: players catch the Baron almost every time, nobody picks the Armored Escort, or Choke still stands out in the choice log.
