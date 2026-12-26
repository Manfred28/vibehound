# 0026 — On-Expire Shares the On-Hit Partial Charge

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.19`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/relayCharge.ts`, `src/game/chainCompiler.ts`, `src/game/ordnance/moduleCatalog.ts`, `src/game/moduleRoles.ts`

## Context & Observed Data
- A shot with no pierce left expires on the hit, so On-Expire fires at the same pace as On-Hit, and on misses as well.
- After `0022` limited On-Hit, the same barrel with On-Expire killed bosses about twice as fast.

## Decision
- On-Expire payloads fire at the power recharged since the last one, by the same rule and numbers as On-Hit (`0022`): full after half the payload's own reload, never below 10%, full when a fight starts.
- The `+` card said it double-fires the payload. The game never did that, and under a shared recharge a second shot would add only 10%. The card now states 115% power, which is what it always fired at.
- `estimatedDps` counts every expiring shot of a volley and their shared recharge.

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

- Flight log C8 uses On-Expire. Its first three fights take about as long as before (34 / 34 / 38s → 36 / 36 / 39s). The pilot clears 0 of 40 with and without this change: C8 fell from 50% to 0% when PR 26 merged, in its fourth fight. The 60% for C8 in `0022` was measured before that merge.
- `run-sim --runs 20 --asc 0`: fresh chart 47/60 before and after; the pilot rarely builds On-Expire chains.
- **Revisit Triggers**: On-Expire is picked far less than On-Hit, or a barrel with it beats the same barrel with On-Hit by more than a quarter.
