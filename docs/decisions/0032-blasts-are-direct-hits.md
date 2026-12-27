# 0032 — Blasts Are Direct Hits

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.25`
- **Status**: `Prototype`
- **Affected Files**: `src/game/ordnance/blastHit.ts`, `src/game/ordnance/arcChain.ts`, `src/game/ordnance/detonations.ts`, `src/game/ordnance/bulletCollisions.ts`, `src/game/ordnance/bulletHit.ts`, `src/game/ordnance/sirenDrops.ts`, `src/game/ordnance/ballLightning.ts`, `src/game/ordnance/emitBeam.ts`, `src/game/ordnance/moduleCatalog.ts`

## Context & Observed Data
- Clockwork Mine's blast counted as secondary damage. Set off by proximity, its normal use, it ignored crits, Voltaic Choke, Thermal Overpressure, Armor Shredder and On-Crit Relay. All of them worked on contact.
- A boss (radius 136 and up) set mines off from farther away than the blast reached, so they went off and did nothing to it.
- Voltaic Choke never chained from Siren Torpedo, Ball Lightning or Prism Beam, although its card says so.

## Decision
- An area attack that is the weapon's design is a **direct hit** on everything in it. It crits, uses armor and burn bonuses, and applies every status of the gun. This covers Clockwork Mine, Gravity Vortex's opening burst and Vitriol's splash; Siren Torpedo and Glacial Pincer's clap already worked this way.
- **Once per blast**, on the enemy that set it off or is nearest the centre: On-Hit, On-Crit and On-Shatter links, chain lightning, crit relics.
- The enemy that trips a mine is always hit.
- Gravity Vortex's opening burst reaches as far as the well. The well's own ticks stay plain damage over time.
- Voltaic Choke chains once per Siren shell, Prism Beam and Ball Lightning pulse.
- Clockwork Mine's base damage drops from 38 to 32 (50 to 42 upgraded), because every blast can now crit and carry statuses.
- Chain jumps, Discharge, Shatter, Boil and splinters stay secondary (`ORD-R12`).

## Reasoning & Trade-offs
- `ORD-R12` exists to stop loops. The caps that do that are on links and jumps, so weaker blast hits added no safety.

## Rejected Alternatives
- Only the enemy that trips the mine takes a direct hit: two enemies in the same blast would still follow different rules.
- Statuses on every tick of the well: they would stack to the cap in under a second.

## Verification & Revisit Triggers
Damage per second at Ascension 0 with the test pilot, before > after. Mine rows: 6 fights per cell, others 12. All mine numbers here were measured **before** the base damage cut to 32 / 42, which was not simulated; the full `run-sim` was not run either.

| Barrel | Act 1 skirmish | Act 2 skirmish | Act 1 boss | Act 2 boss |
|---|---|---|---|---|
| Rivet (unchanged) | 41 | 45 | 49 | 56 |
| Voltaic, Rivet (unchanged) | 61 | 74 | 80 | 94 |
| Mine | 10 > 11 | 11 > 13 | 7 > 16 | 3 > 17 |
| Deadeye, Mine | 11 > 10 | 11 > 15 | 8 > 19 | 4 > 21 |
| Voltaic, Mine | 11 > 15 | 11 > 20 | 9 > 26 | 5 > 30 |
| Rivet, On-Hit, Mine | 77 > 78 | 98 > 97 | 113 > 113 | 135 > 135 |
| Voltaic, Siren | 49 > 60 | 58 > 76 | 52 > 73 | 61 > 85 |
| Voltaic, Ball Lightning | 44 > 56 | 58 > 75 | 46 > 59 | 57 > 77 |
| Voltaic, Prism Beam | 35 > 52 | 46 > 67 | 52 > 69 | 61 > 84 |
| Vortex | 28 > 31 | 30 > 30 | 25 > 25 | 29 > 29 |
| Vitriol | 43 > 43 | 56 > 57 | 63 > 62 | 70 > 70 |

- Upgraded worst case (Deadeye, Voltaic, Twin, Mine, On-Crit, Deadeye, Mine): 91 > 253 and 143 > 412 on bosses. The same barrel with Rivets does 446 and 680. At most 4 payload volleys per shot, before and after.
- Packed crowd of 1, 6 and 18 enemies: damage per enemy does not grow with the crowd, and at most 2 payload volleys fire per shot.
- **Revisit Triggers**: the test pilot keeps its distance and wastes most mines, so a player who lures enemies in gets more. With five upgraded modifiers, one volley of mines into a waiting crowd does about 5 times what it did, and about 2 to 3 times a Siren shell. The base damage cut answers this; tune it further if playtests disagree.
