# Proposal: every boss in its own place

**Status:** proposal, not built. Visual only: no hazards, no change to bosses, hull or damage.

## Why it is cheap
The game already has seven painted places with their own colours (`BIOME_ACT_REGISTRY` in `src/game/biomes.ts`). Normal runs show three of them. All seven images are already loaded at start, so using them adds nothing to the download. Only two bosses need new paintings.

| Boss | Act | Now fights in | Proposed place | Art |
| --- | --- | --- | --- | --- |
| Baron von Whiskers | 1 | Twilight sky | Twilight sky, unchanged: he is the Act 1 sky | Ready |
| Lady Arachne | 1 | Twilight sky | **Cinder Caverns**: bridges and purple crystal | Ready, unused in runs |
| Rook Calloway | 1 | Twilight sky | **The Back Room**: his card club, seen from above | **New** |
| Ignis | 2 | Molten Core | Molten Core, unchanged | Ready |
| Lord Purrdition | 2 | Molten Core | **Ashen Sanctum**: ruined cathedral with the great bell-wheel | Ready, unused in fights |
| The Vault King | 2 | Molten Core | **The Treasury**: a round vault with shelves of seized parts | **New** |
| Nyx | 3 | Eternal Light | **The Endless Dark**: brass rings and lamps, the machine's own depths | Ready, unused in runs |
| The Maw | 3 | Eternal Light | **The Final Maw**: trench walls and jaws | Ready, unused in runs |
| Solarius | 3 | Eternal Light | Eternal Light, unchanged: stained-glass dome | Ready |

## What changes
1. **Pick the place by boss.** One table, `BOSS_ARENAS: Record<BossKindId, biome id>`, read in `startEncounter` (`src/game/engine/stageStart.ts`). If the encounter has a `bossKind`, use its row; otherwise the act's sky as today. `rt.biome` is only read when drawing, so gameplay cannot move.
2. **Flight logs too.** Return to Sender, Calloway's Ante and The Long Watch use the same table. In The Long Watch the place changes between bosses, which sells five bosses in five places.
3. **An arrival.** During the boss intro, cross-fade from the act's sky to the boss's place over about 0.8 s, with the place name under the boss name. With reduced motion on, cut instead of fading.
4. **The chart.** The act map keeps its own painting. The boss stop may get a small round picture of its place.

**Also worth fixing:** the Act 3 chart shows the Ashen Sanctum painting, but its fights are in Eternal Light. Once Purrdition owns the Sanctum this will look wrong, so Act 3's chart should switch to an Eternal Light picture.

## New art: two paintings
Same rules as the existing arena paintings: seen from above, 16:9, about 1376×768, JPG under 1 MB, in `src/assets/images/`.
- **The middle 60% stays dark and plain.** Detail belongs at the edges. Trench and cathedral are the models to follow.
- No planes, airships or round bright dots, which read as enemies or bullets. If one is unavoidable, mask it in `calmBackdrop.ts`.
- **The Back Room:** green felt fading to black in the middle; lamps, card tables, chips and cigar smoke at the edges. Warm brass and deep green. His card-table attack must still stand out from the felt.
- **The Treasury:** a round vault floor; ledgers, coin stacks, tagged gears and mainsprings around the rim. Cold steel and dull gold. Coins at the edge only, so they are never mistaken for Scrip.

## Order
1. Table, flight logs, and the seven ready places. Rook and the Vault King keep the act sky meanwhile.
2. The arrival and the Act 3 chart picture.
3. The two paintings.

Each step can ship alone.

## Done when
- A test checks that every `BossKindId` has a place and that a boss fight uses it.
- `npm run engine-trace` is identical before and after.
- Screenshots of all nine bosses in their busiest phase at 1440×900, 844×390 and 375×812. Bullets and warning marks are readable in each. The most likely trouble: Arachne's purple shots on purple crystal, Purrdition's red on red cloud, and Solarius's gold near the bright windows. Fix with the scrim in `arenaRenderer.ts`, never by changing bullet colours.
- The frame rate in Nyx's place is no worse than today. The Endless Dark draws extra animated layers, and Nyx is one of the busiest fights.

## Left out on purpose
Arena hazards, moving walls and place-specific rules. They would change balance for nine bosses. If wanted later, start with one boss.
