# 0036 — Napalm and Cryo-Spire Return

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.29`
- **Status**: `Accepted`
- **Affected Files**: `src/game/chainCompiler.ts`, `src/game/ordnance/moduleCatalog.ts`, `src/game/ordnance/detonations.ts`, `src/game/ordnance/cryoOrdnance.ts`, `src/game/ordnance/emitBullets.ts`, `src/game/ordnance/zones.ts`, `src/game/rendering/fireZoneRenderer.ts`, `src/game/meta/chartPages.ts`, `scripts/lib/barrelPolicy.ts`

## Context & Observed Data
- Napalm Canister and Cryo-Spire Beacon were cut from the module list in `10239f9`. Their combat code, art and sounds stayed, but no player could get them. No reason was recorded.
- Incendiary Flare+ promised a 2.5 s burning patch. The flag was set and never read, so there was no patch.
- Fire zones were drawn as a tinted disc with small triangles, and under the enemies, so a patch on a boss could not be seen.

## Decision
- **Napalm Canister** (Fire): bursts into an 84 px fire for 3.2 s (100 px and 3.8 s upgraded) and Ignites what it splashes. Unlocks on `P13`. New role: lingering fire cloud.
- **Cryo-Spire Beacon** (Frost): plants a spire at the aim that Chills everything around it 3 times, then bursts into shards. Unlocks on `P32`. New role: planted Chill field.
- One spire per cast, made stronger by extra shots, like Ball Lightning. The limit of 3 standing spires is gone.
- Overlapping fires add up in full. Before, all of them together did at most 1.45 times the strongest one. This also covers fires left by relics and barrel rolls.
- Napalm's burst and the spire's pulses are direct hits, as in `0032`.
- **Incendiary Flare+** leaves a 52 px patch for 2.5 s where it hits, not where it runs out. Its links fire on the hit.
- New fire art: a charred, glowing bed and animated flames. The flames are full behind enemies and a light veil in front of them. Stacked fires are dimmed.
- The `run-sim` draft bot no longer fills its last slot with a trigger it cannot link. It did so in 5.2% of runs before this change and 5.4% after, over 4,000 runs, against a limit of 5%; now 0.6%.
- Incendiary Flare uses its own flare art. It used to share the napalm drum.

## Rejected Alternatives
- Keeping the old limits: late multicast builds took 148 s (Napalm) and 182 s (Spire) per boss, against 47–100 s for Hoarfrost, Rivet and Flare.
- A real spire for every multicast shot: about as strong, with up to 65 spires on average instead of 6 (late Rivet On-Hit builds: 22).
- Flames fully in front of enemies: hid small enemies and their aim lines.

## Verification & Revisit Triggers
- Fixed barrels in real fights with a pilot that cannot die, 6 seeds each, so read differences under about 15% as noise. Mean seconds to clear, boss / skirmish:

| Gun | Alone, Act 1 | Twin Barrel, Act 2 | Multicast +, Act 3 | Damage +, Act 3 | On-Hit payload, Act 3 |
|---|---|---|---|---|---|
| Napalm | 102 / 41 | 70 / 56 | 78 / 39 | 49 / 30 | 27 / 20 |
| Cryo-Spire | 112 / 41 | 72 / 36 | 42 / 20 | 66 / 28 | 17 / 16 |
| Incendiary Flare | 121 / 55 | 108 / 94 | 79 / 51 | 55 / 31 | 26 / 19 |
| Hoarfrost | 87 / 50 | 74 / 90 | 47 / 39 | 24 / 22 | 17 / 16 |
| Rivet | 105 / 45 | 75 / 66 | 72 / 52 | 49 / 27 | 26 / 18 |

- `run-sim` with the fixed bot: no stalls or NaN, 28/30 fresh-chart runs won. Its results do not compare with runs from before the bot fix.
- Drawing 24 large fires takes about 1 ms per frame on the development Mac.
- **Revisit Triggers**: Cryo-Spire clears late skirmishes faster than any gun above, although Cryo should deal the least damage; or fire builds win by stacking relic fires.
