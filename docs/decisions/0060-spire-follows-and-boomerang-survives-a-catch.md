# 0060 — Cryo-Spire follows the fight, Boomerang Vane survives a catch

## Metadata
- **Date**: `2026-12-29`
- **Game/Balance Version**: `1.18.51`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/livingWeapons.ts`, `src/game/ordnance/boomerangFlight.ts`, `src/game/ordnance/moduleCatalog.ts`, `src/game/moduleRoles.ts`

## Context & Observed Data
- A player saw a Cryo-Spire stand in a corner for a whole boss fight, and Boomerang shots vanish early.
- A spire planted by a link never moved, and every hit kept it alive: at worst 26.5 of 30 s with the boss out of reach.
- A fired spire landed at most 380px away, while the boss was farther than that 72–87% of the time. It gained 6% size per shot and lost about 10% before the next, so alone it stayed 2% above its base size.
- A boomerang ended when it touched the plane. For a plane that sat still or drifted that was after 1.0–1.2 s with Rivet (2.8 s while weaving), and the upgrade did nothing.

## Decision
- **Cryo-Spire**
  - After 1.5 s with an enemy in the arena but none in its field, it shatters and refreezes on the auto-aim target. Its field draws in for the last 0.35 s.
  - It is planted up to 560px away (was 380). The Big One keeps 380.
  - It starts to shrink only after 1 s without a feed.
- **Boomerang Vane**: a caught shot goes out again at the nearest enemy while it has turns left. A catch costs 70% of its damage, like a turn after a hit.

## Reasoning & Trade-offs
- Damage per hit is unchanged for both guns. The gain is time in reach.
- A catch has to cost something, or parking beats weaving (`ORD-R7`).

## Rejected Alternatives
- **Base radius 150px**: helps less than moving, and does nothing for a stranded spire.
- **More boomerang lifetime**: legs end by distance, so it changes nothing.
- **A free catch that only skips the last way back**: Rivet did 73 DPS parked against 59 weaving.
- **A catch at half damage**: still 66 against 59.

## Verification & Revisit Triggers
- Boss held in its first phase, 30 s, 8 seeds, test pilot. DPS and share of time with the boss in the field, Acts 1 / 2 / 3:

| Barrel | DPS before | DPS after | In field before | In field after |
|---|---|---|---|---|
| Spire | 28 / 38 / 36 | 48 / 52 / 51 | 52 / 66 / 68% | 84 / 90 / 94% |
| Rivet, On-Hit, Spire | 105 / 140 / 144 | 136 / 160 / 167 | 38 / 53 / 51% | 59 / 69 / 68% |

- Boomerang against an Act 2 boss from the same spot, 4 seeds, DPS parked / weaving:

| Barrel | Before | After |
|---|---|---|
| Boomerang, Rivet | 55 / 57 | 62 / 59 |
| Boomerang+, Rivet | 55 / 62 | 68 / 64 |
| Boomerang+, Flak | 70 / 91 | 95 / 97 |
| Boomerang, Rail | 65 / 59 | 71 / 59 |

- Rail already did better parked before this change.
- Build lab, Act 3: the strongest Boomerang barrel went from 4.9x to 5.0x, the strongest Spire barrel found from 3.7x to 4.1x (6.6x to 7.7x in Act 2, with 8 slots that a run does not have there).
- `run-sim`, 40 runs per rank: 19 to 21 won at Ascension 0, 9 to 10 at Ascension 3, which is within noise.
- Nobody has played either by hand yet.
- **Revisit Triggers**: a Boomerang barrel passes 5.2x, Boomerang with Rail Slug makes parking worthwhile, or the spire's move is hard to notice.
