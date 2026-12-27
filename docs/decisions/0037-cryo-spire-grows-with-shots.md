# 0037 — Cryo-Spire Grows With Extra Shots

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.30`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/cryoOrdnance.ts`, `src/game/ordnance/emitBullets.ts`, `src/game/rendering/cryoSpireRenderer.ts`, `src/game/rendering/projectilesRenderer.ts`, `src/game/ordnance/moduleCatalog.ts`

## Context & Observed Data
- Both revisit triggers of `0036` were open: Cryo-Spire cleared late skirmishes fastest although Cryo should deal the least damage, and stacked relic fires had not been measured.
- Extra shots only added damage to the spire, at full value. The field kept its size, and the only sign was the generic overcharge ring.

## Decision
- Each extra shot widens the spire by 12%, at most +50% (110 to 165 px, upgraded 130 to 195 px). The shard burst grows with it.
- Each extra shot adds half a shot of damage instead of a full one. Area is the spire's niche, damage is not.
- The crystal grows with the shots and gains side crystals at 2, 4 and 6. This replaces the green overcharge ring on spires.
- Stacked fires stay as they are, relic fires included.

## Rejected Alternatives
- Wider with full damage: late multicast bosses in 38 s, faster than every other gun measured.
- 35% of a shot: 84 s per boss, slower than Napalm, for no real change in skirmishes.
- Adding only half of each further fire, or the old limit of 1.45 times the strongest: Napalm slows to 96 s and 136 s per late boss. Neither changes how strong the relic fires are on other guns.

## Verification & Revisit Triggers
- Fixed barrels in real fights with a pilot that cannot die, 16 seeds each. Mean seconds to clear, boss / skirmish:

| Gun | Twin Barrel, Act 2 | Multicast +, Act 3 | Damage +, Act 3 | On-Hit payload, Act 3 |
|---|---|---|---|---|
| Cryo-Spire before | 74 / 36 | 45 / 23 | 65 / 25 | 16 / 18 |
| **Cryo-Spire now** | 96 / 40 | 61 / 24 | 65 / 25 | 19 / 18 |
| Hoarfrost | not run | 47 / 33 | 23 / 22 | 16 / 17 |
| Rivet | not run | 66 / 43 | 48 / 25 | 25 / 19 |
| Napalm | not run | 73 / 34 | 49 / 27 | 26 / 19 |
| Incendiary Flare | not run | 81 / 44 | 54 / 29 | 25 / 19 |

- Late skirmishes barely depend on the spire's damage: 60 times as much per extra shot still takes 15 to 19 s, because waves take time to arrive. Its lead there comes from area.
- Crucible Heart, Afterburn Trail and Alchemical Condenser together, late multicast: Rivet 66 / 43 to 65 / 40, Napalm 73 / 34 to 72 / 34, Flare 81 / 44 to 80 / 44. On Rivet at most 3 fires overlap, and they do 11% of boss damage.
- **Revisit Triggers**: Cryo-Spire beats late bosses faster than Hoarfrost, or its Twin Barrel build feels weak in Act 2.
