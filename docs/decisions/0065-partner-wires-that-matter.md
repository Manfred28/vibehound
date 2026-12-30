# 0065 — Partner wires that go live and can reach you

## Metadata
- **Date**: `2026-12-30`
- **Game/Balance Version**: `1.18.56`
- **Status**: `Accepted`; changes the Card Partner numbers of `0063`
- **Affected Files**: `src/game/enemies/rookPackCats.ts`, `src/game/engine/hazardsSystem.ts`, `src/game/world/hazardTypes.ts`

## Context & Observed Data
- In Elite fights a Partner wire went live only 0.6 times per fight, against 4.0 card walls and 2.4 dealer hands (120 fights, Ascension 0).
- **Too slow**: Partners live about 3s, but a wire hung slack for 2.2s first. Only 3.2 of 11.9 wires got past that, and then the shared big-attack lock was taken 79% of the time.
- **Too short**: a wire warns at least 180px from the player and swept 176px (`110px/s` for 1.6s), so it could hardly reach anyone. It did no measurable damage, even to a pilot who never saw it.

## Decision
- **A new wire hangs slack for 1.0s** before its first warning (`openingSlackSec`), then 2.2s between later ones as before.
- **A live wire sweeps at `160px/s`** (256px). The 0.7s warning, 180px distance, 10 damage and single hit stay. The player flies at 291px/s.

## Rejected Alternatives
- **Wires first in line for the lock**: the lock alone held up only a third of the waiting time, and it would cost walls and hands.
- **The shorter wait alone**: about as many wires, but they still did next to no damage.

## Verification & Revisit Triggers
- 120 fights per row on the same seeds. "Slow" is the test pilot acting `0.2s` late.

| Fight | Live wires | Hull lost, difference |
|---|---|---|
| Elite, Asc 0 | 0.6 → 1.8 | +0.1 ± 0.4 |
| Elite, Asc 0, slow | 0.8 → 1.9 | +1.9 ± 2.3 |
| Elite, Asc 3 | 0.7 → 1.6 | +0.3 ± 0.5 |
| Elite, Asc 3, slow | 0.8 → 2.1 | -1.4 ± 3.1 |
| Skirmish, Asc 0 | 0.3 → 1.1 | +0.1 ± 0.1 |
| Skirmish, Asc 0, slow | 0.3 → 1.4 | -3.2 ± 1.2 |
| Skirmish, Asc 3, slow | 0.3 → 1.4 | -3.8 ± 1.5 |

- Slow pilots lose less in skirmishes because Partners shoot less while they work a wire.
- `stray-lab`, 600 flights: Partner `0.97 ± 0.27`, `0.45 ± 0.34`, `0.98 ± 0.57` in Acts 1 to 3. He stays in `STRAYS` for all three.
- `run-sim -- --asc 2 --runs 75`: 139 of 300 runs won, 145 at `1.18.54`. Within noise.
- **Revisit** if hand-play finds wires come too often in skirmishes, or if his Elite fights still feel quiet (they fire about a fifth of the bullets of other packs).
