# 0022 — On-Hit Partial Charge, Additive Damage Mods & 10% Less Weapon Damage

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.15`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/relayCharge.ts`, `src/game/ordnance/emitCast.ts`, `src/game/ordnance/moduleCatalog.ts`, `src/game/chainCompiler.ts`, `src/game/challenges/flightLogs.ts`, `src/game/rendering/`

## Context & Observed Data
- Two real runs killed Nyx in 17–18s without losing hull: wasp → rivet → nova (Welded Free Relay plus On-Hit), and rivet → mine (On-Hit).
- Rebuilt in the headless engine, neither lost a boss, elite or escort fight at any Ascension. Even with 5× boss hull the wasp build never lost.
- The cause is On-Hit: a rapid carrier fired a slow, heavy payload on every hit and skipped its reload. The module itself hardly matters; a Rail Slug instead of the mine was just as fast.

## Decision
- **Partial charge**: an On-Hit link (Welded Free Relay included) still fires on every hit, at the power recharged since the last one. It is full after half the payload's own reload and never below 10%. Each hit empties it. A fight starts fully charged.
- Weak payloads are drawn smaller and dimmer, with fainter blasts.
- On-Crit, On-Kill, On-Bounce, On-Expire and On-Shatter are unchanged (On-Expire follows in `0026`).
- **Weapon damage**: base and `+` damage of every projectile module is 10% lower, rounded.
- **Damage mods add up**: the damage bonuses of different modifiers on one weapon add (+60% and +32% give +92%, not +111%). Multicast damage penalties, tune-ups, crit and fire rate still multiply.
- `estimatedDps` counts On-Hit hits per cycle and their shared recharge.
- **Flight logs**: enemy and boss hull is lower, because their fixed barrels and timers were tuned to the old damage.

## Reasoning & Trade-offs
- Shooting faster no longer multiplies the payload, while slow carriers and mods on the payload keep their full value.
- Status stacks (Acid, Chill, Charge) of a weak payload are not reduced.
- Ascension 0 may get somewhat harder; that is accepted.
- Additive mods mostly weaken weapons with three or more damage mods; one mod keeps its full value, two lose about 9%.
- The damage cut sits in the module numbers, not in a hidden multiplier at the end.

## Rejected Alternatives
- Weakening only repeat payloads of one volley: Nyx took 22s instead of 20s with the mine build.
- A real cooldown (at most one payload per recharge): On-Hit fell behind a single fully buffed weapon.
- A damage multiplier at the very end: hidden from the player and the same for every build.

## Verification & Revisit Triggers
- Median kill time at Ascension 6, before → after (8 fights each): wasp build Nyx 14s → 23s, Maw 3s → 11s; mine build Nyx 22s → 46s, Maw 10s → 28s (1 of 8 lost); one Rail Slug with seven mods Nyx 24s → 32s; Rivet → On-Hit → Rail Slug Nyx 18s → 27s.
- The `run-sim` and `flight-sim` numbers below were taken before damage mods became additive; only C6 was flown again afterwards (every marked offer 65%, no offers 55%, 20 flights).
- `run-sim --runs 20`: Ascension 0 36/60 → 37/60, Ascension 3 18/60 → 18/60, fresh chart 54/60 → 49/60. With the reworked Oracle Birman mines and Rook / Vault King biomes merged in, main against this change: Ascension 0 30/60 → 28/60, fresh chart 43/60 → 39/60. The pilot rarely builds On-Hit chains, so this says little about them.
- `flight-sim --flights 30`, cleared before → after the hull retune: C1 30% → 23%, C5 97% → 93% (13% without the retune), C6 every marked offer 83% → 73%, C8 50% → 60%, C12 20 / 33 / 30 / 23% → 17 / 23 / 23 / 23%. Gold got rarer on C5 (23% → 7%) and for Bruiser on C12 (30% → 0%).
- **Revisit Triggers**: finished builds still win every Ascension 6 fight, or nobody takes On-Hit Relay any more.
