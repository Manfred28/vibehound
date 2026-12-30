# 0064 — The Vault King fights like his cats

## Metadata
- **Date**: `2026-12-30`
- **Game/Balance Version**: `1.18.55`
- **Status**: `Accepted`; finishes the boss tie-in left open in `0060-vault-king-pack`
- **Affected Files**: `src/game/enemies/vaultKingBoss.ts`, `src/game/rendering/projectilesRenderer.ts`

## Context & Observed Data
- The Vault King's cats teach two shots: coins that fly back (Munchkin) and coins that grow (Korat). Their boss used neither.

## Decision
No extra bullets, only new behaviour for existing ones:
- **Treasury Dial, from Phase 2**: the 4 gold coins thrown nearest the player stop 300px out, hang `0.8s` on a pale thread and return to him at `320px/s`. If all 4 do not fit under the limit of returning coins, the whole dial flies straight.
- **Opening volley, Phase 3**: the middle bar grows from radius 8 to 30 between 110 and 330px of flight. Same damage. It is drawn as a flat ingot inside the dark rim that marks its reach, not as a Korat coin.

## Reasoning & Trade-offs
- The nearest coins return because those thrown up at the wall behind him would never be seen.
- The last coins come home during his resting pause, so that pause is a little less empty than before.

## Verification & Revisit Triggers
- 80 fights per row on the same seeds, Act 2 lab builds, the plane never falls. "Slow" acts `0.2s` late. All 320 fights were won, and no shot was turned straight by the limits.

| Fight | Hull lost before | After | Difference |
|---|---|---|---|
| Asc 0 | 27.3 | 26.0 | -1.3 ± 1.3 |
| Asc 0, slow | 79.9 | 75.9 | -4.0 ± 1.9 |
| Asc 3 | 31.5 | 30.0 | -1.5 ± 1.5 |
| Asc 3, slow | 92.2 | 87.6 | -4.6 ± 2.2 |

- Fight time stayed at 23 to 24s. Left as is: he is already one of the hardest Act 2 bosses.
- **Revisit** if hand-play finds returning coins and lockboxes too much at once (shorten the hang first).
