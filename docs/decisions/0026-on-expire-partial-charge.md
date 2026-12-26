# 0026 — On-Expire Shares the On-Hit Partial Charge, Act 3 Halos Close In

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.19`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/relayCharge.ts`, `src/game/chainCompiler.ts`, `src/game/ordnance/moduleCatalog.ts`, `src/game/moduleRoles.ts`, `src/game/enemies/implodingHalo.ts`, `src/game/engine/aceMiniboss.ts`, `src/game/rendering/hazardsRenderer.ts`, `src/game/challenges/flightLogs.ts`, `scripts/lib/simPilot.ts`

## Context & Observed Data
- A shot with no pierce left expires on the hit, so On-Expire fires at the same pace as On-Hit, and on misses as well.
- After `0022` limited On-Hit, the same barrel with On-Expire killed bosses about twice as fast.

## Decision
- On-Expire payloads fire at the power recharged since the last one, by the same rule and numbers as On-Hit (`0022`): full after half the payload's own reload, never below 10%, full when a fight starts.
- The `+` cards of On-Expire, On-Kill and On-Shatter said they double-fire the payload. The game never did that. The cards now state the power they always fired at (115%, 130%, 145%), and `estimatedDps` no longer counts the extra shot.
- `estimatedDps` counts every expiring shot of a volley and their shared recharge.
- **Preceptor Aurelia** (the Act 3 ace) uses the same closing halo as Oracle Birman, larger and faster (`spawnImplodingHalo`). Solarius keeps his expanding halos.
- **Act 3 halos** are drawn as the cathedral's round window: pale glass in iron and brass, with finials pointing the way they travel. Before, they were gold like Calico's amber yarn.
- **Flight log C8**: enemy hull 2.55 → 2.25, because its barrel is On-Expire.

## Reasoning & Trade-offs
- On-Expire keeps its higher power (105% / 115% against 80% / 105%) and still fires on misses. It gets little from carriers that pierce, which leave the screen first.
- Wide volleys such as Brass Nova lose less, because many of those shots never reach a target.

## Rejected Alternatives
- Exempting shots that expire without a hit: two rules on one card, and Flak would keep the full multiplier.

## Verification & Revisit Triggers
Median boss kill time at Ascension 6, 8 fights each, `+` mods throughout. Rivet carriers are the base version, which does not pierce:

| Carrier → payload | On-Hit Nyx / Maw | On-Expire before | On-Expire after |
|---|---|---|---|
| Twin Rivet → Rail Slug | 39s / 24s | 19s / 9s | 37s / 23s |
| Twin Rivet → Sky-Mine | 26s / 14s | 16s / 4s | 24s / 14s |
| Single Rivet → Rail Slug | 47s / 30s | 31s / 19s | 44s / 28s |
| Twin Flak → Rail Slug | 40s / 24s | 19s / 7s | 38s / 22s |
| Brass Nova → Rail Slug | 54s / 36s | 39s / 24s | 49s / 32s |

- Flight log C8, 100 flights: 64% before, 42% with the On-Expire change, 62% with the lower hull. C11 and C12 (30 flights each) did not change.
- The pilot cleared C8 0% of the time after PR 26, because it read every halo as expanding and flew into the closing ones. It now reads the direction. Pilot results for Act 3 fights between PR 26 and this change are too low.
- `run-sim --runs 20 --asc 0`, both with the fixed pilot: fresh chart 52/60 before, 53/60 after; Act 3 elite fights 31 of 33 before, 30 of 33 after. The pilot rarely builds On-Expire chains.
- **Revisit Triggers**: On-Expire is picked far less than On-Hit, or a barrel with it beats the same barrel with On-Hit by more than a quarter.
