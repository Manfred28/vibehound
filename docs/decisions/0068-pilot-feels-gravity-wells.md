# 0068 — The test pilot feels gravity wells

## Metadata
- **Date**: `2026-12-31`
- **Game/Balance Version**: `1.18.58` (unchanged: nothing in the game changed)
- **Status**: `Accepted`
- **Affected Files**: `scripts/lib/pilotThreats.ts`, `scripts/lib/simPilot.ts`, `docs/VERIFICATION_RULES.md`

## Context & Observed Data
- Elite fights of the Maw's pack in Act 3 cost 123 hull at Ascension 0 and 147 at Ascension 3 in a headless comparison, against 9 to 21 for the packs of Nyx and Solarius. About 60% came from `void_well`, the gravity well of the elite Maine Coon.
- **The pilot was at fault.** It read the well as a plain blast, stepped just outside the rim and waited there. The well pulls at up to 88px/s from 1.48 times its radius, so it dragged the plane back in: 31% of wells hit, half of them within 2px of the rim. With the pull switched off in the same fights, elites cost 36 and 40 hull.
- Nyx's own wells and the Maine Coon ace's were misread in the same way.

## Decision
- The `runeSeals` reader also reports a well's pull, and the pilot adds that drift to every path it plans. A test compares the drift with the engine's.
- The well, its frequency and the pack stay as they are.

## Rejected Alternatives
- **A weaker or rarer well**: once the pilot allows for the pull, wells cost 1 to 3 hull per elite fight.
- **Letting the pilot foresee where the Maine Coon's orbs burst**: it would cut elites to 21 and 25 hull, but nothing on screen shows when an orb will burst, and the pilot may only use what a player can see.

## Verification & Revisit Triggers
- 80 fights per row on the same seeds, Act 2 lab builds, the plane never falls. Hull lost:

| Maw's pack | Old pilot | New pilot | of which wells |
|---|---|---|---|
| Skirmish, Asc 0 | 6.4 ± 1.2 | 6.5 ± 1.2 | 0 |
| Skirmish, Asc 3 | 7.2 ± 1.3 | 7.4 ± 1.4 | 0 |
| Elite, Asc 0 | 122.9 ± 6.4 | 34.6 ± 2.7 | 0.6 (was 74.6) |
| Elite, Asc 3 | 146.8 ± 7.9 | 43.6 ± 3.8 | 2.6 (was 86.0) |

- The same fights with the packs of Nyx and Solarius are identical with both pilots.
- 300 full runs at Ascension 2, Act 3 fights: the Maw's elites fell from 62.9 ± 5.9 hull and 12 deaths in 38 fights to 21.6 ± 3.9 and 3 in 43. Nyx herself fell from 32.6 ± 3.6 to 24.8 ± 3.5. Runs won: 145 before, 156 after.
- `stray-lab`, 600 flights, Maine Coon: 3.14 ± 0.31 in Act 1, 1.81 ± 0.35 in Act 2, 4.31 ± 0.56 in Act 3 (old pilot: 3.30, 1.87, 4.75). Her attacks did not change, so she keeps her places. She is above the limit in Act 3, where `0062` kept her on purpose.
- Older numbers for Nyx, the Maw's elites and Maine Coon aces are too high. Compare only numbers from the same pilot.
- **Still above the other packs**: 35 to 44 hull against 9 to 21, nearly all from the Maine Coon's bursting orbs. Revisit if players call the bursts unfair: a visible fuse on the orb would be the first thing to try.
