# 0030 — Orbit Gimbal, Boomerang Vane, In-Flight Relay

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.23`
- **Status**: `Prototype`
- **Affected Files**: `src/game/ordnance/orbitFlight.ts`, `src/game/ordnance/boomerangFlight.ts`, `src/game/ordnance/gunFit.ts`, `src/game/ordnance/bulletTriggers.ts`, `src/game/ordnance/bulletCollisions.ts`, `src/game/chainCompiler.ts`, `src/game/meta/chartPages.ts`

## Context
- Request for modules that change how shots fly, not only their numbers. The worry was that orbiting shots need no aim and grind whatever they touch, as Clockwork Escort did (`0002`).

## Decision
- **Orbit Gimbal** (Modifier). The next gun's shots circle the plane for 2.5s, then fly at the nearest enemy, with +30% damage (+55% upgraded). Between two guns they circle the first gun's shot at 80% (105%) and leave when it is gone.
  - Orbiters spend pierce per hit. A piercing one can hit the same enemy again after 0.5s, for half damage.
  - Linked orbiters use the On-Hit partial charge, split over the volley, in place of a limit on their number. At most 12 circle the plane: one more sends the oldest off early, so nothing is lost.
  - Only Chaff Canister clears enemy bullets while orbiting, within its usual limits: 4 per canister (7 upgraded), 6 per second in all (`ORD-R2`). Its longer life near the plane is the point: a defensive use for Orbit. Glacial Pincer cannot orbit, because its flight path is what makes it clap.
- **Boomerang Vane** (Modifier). A shot turns back at the plane on a hit or at full range, passes through everything on the way, and ends if it touches the plane. A dodged one goes for the nearest enemy again: 2 throws, 3 upgraded. A turn after a hit costs 40% of its damage. Pierce comes back at each turn.
- **In-Flight Relay** (Trigger). Fires the next gun every 200px, up to 3 times, at 70% (95%), with the On-Hit partial charge.
- Chart: they join `P02`, `P09` and `P30`, so whoever owns those pages has them at once. Prices are unchanged.
- The unused Clockwork Escort flight code is gone.

## Reasoning & Trade-offs
- No damage penalty for Orbit: without a bonus it was 3% to 53% slower than no modifier at all with single-shot guns, because shots arrive late and the pilot keeps its distance.
- Catching a boomerang ends it, so moving pays and parking does not (`ORD-R7`).

## Verification & Revisit Triggers
Median seconds to clear at Ascension 0 with the test pilot, 5 fights each (links: 4), base modules:

| Barrel | Rook | Ignis | Act 2 skirmish |
|---|---|---|---|
| Rivet | 99 | 188 | 73 |
| Heavy Brass, Rivet | 74 | 134 | 62 |
| Orbit, Rivet | 81 | 178 | 102 |
| Boomerang, Rivet | 84 | 154 | 85 |
| Rail | 96 | 202 | 70 |
| Heavy Brass, Rail | 77 | 149 | 55 |
| Orbit, Rail | 80 | 168 | 84 |
| Boomerang, Rail | 76 | 133 | 68 |
| Rivet, On-Hit, Rail | 44 | 77 | 37 |
| Rivet, Orbit, Rail | 40 | 74 | 33 |
| Rivet, In-Flight, Rail | 45 | 86 | 35 |
| Flak, On-Hit, Rail | 59 | 100 | 53 |
| Flak, Orbit, Rail | 67 | 110 | 51 |
| Flak, In-Flight, Rail | 45 | 84 | 38 |

- Against a large target that never moves: Orbit with a bare Rail Slug does 1.9x its normal damage within orbit range and 1.2x beyond it. Boomerang+ on Pierce Choke+, Tri-Fan+, Rivet+ does about 4x at 320px while the pilot weaves, because the fan's misses come back and hit.
- Orbiting Chaff, 6 fights each (Rook / Ignis / Act 2 skirmish), stays far from the 6 per second limit, which it reached at most 4% of the time:

| Barrel | Bullets cleared per second | Median seconds to clear |
|---|---|---|
| Chaff | 0.8 / 0.8 / 0.7 | over 300 |
| Orbit, Chaff | 1.4 / 1.2 / 1.2 | over 300 |
| Orbit, Twin, Chaff | 1.8 / 1.6 / 1.7 | over 300 |
| Rivet, Orbit, Chaff | 2.3 / 1.7 / 1.4 | 72 / 139 / 93 |

- `engine-trace` is identical, so barrels without these modules did not change.
- Nobody has played them by hand yet.
- **Revisit Triggers**: Orbiting Chaff makes bullet patterns safe to ignore, orbiting shots hide enemy bullets near the plane, In-Flight behind Flak is always better than On-Hit, or Boomerang with fans and pierce decides boss fights.
