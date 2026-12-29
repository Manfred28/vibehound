# 0060 — The Vault King's Pack

## Metadata
- **Date**: `2026-12-29`
- **Game/Balance Version**: `1.18.51`
- **Status**: `Accepted`
- **Affected Files**:
  - `src/game/world/enemyBullets.ts`, `src/game/world/enemyTypes.ts`, `src/game/world/worldTypes.ts`, `src/game/world/createWorld.ts`
  - `src/game/engine/hazardsSystem.ts`, `src/game/engine/enemyUpdate.ts`, `src/game/engine/enemyDeath.ts`, `src/game/engine/aceMiniboss.ts`
  - `src/game/enemies/treasuryCats.ts`, `src/game/enemies/scaling.ts`, `src/game/enemies/enemyMeta.ts`, `src/game/enemyRegistry.ts`
  - `src/game/tricks/treasuryTricks.ts`, `src/game/tricks/tricks.ts`
  - `src/game/runMap/nodeEncounters.ts`, `src/game/biomes.ts`, `src/game/unitAnimations.ts`, `src/game/sprites.ts`, `src/game/rendering/projectilesRenderer.ts`
  - `scripts/lib/simPilot.ts`, `scripts/lib/pilotThreats.ts`, `scripts/lib/trickThreats.ts`
  - `docs/ENEMY_RULES.md`, `src/game/version.ts`

## Context & Observed Data
- `boss_vault_king` (Act 2 pool) had its own biome (`the_treasury`), but every skirmish, elite, and sky event in a Vault King act still flew with the default Act 2 magma cats (`magma_lynx`, `magma_tortie`, `magma_caracal`).
- The other four bespoke-pack bosses (Arachne, Purrdition, Maw Leviathan, Solarius) each bring their own three-cat squad via `BOSS_PACKS`.

## Decision
- Added three Treasury cats for `BOSS_PACKS.boss_vault_king` and `THE_TREASURY_BIOME`, backed by three new pooled enemy bullet kinematics (`recall`, `ladder`, `swell`) and three Ascension 6 tricks:
  1. **Copper Munchkin (`vault_munchkin`, Light)**: throws 3 `gold_coin` shots (`5` for Elite, staggered `0.7s` / `1.15s` recall groups) that brake over `0.25s`, stop `70px` past the player (`220–420px`), hang with pale threads while the cat slows to `35%`, then home back to the cat at `320px/s`. Coins drop as grey particles and stop hurting immediately when the cat dies, and fade within `0.25s` if stopping within `92px` of the player. Ascension 6 trick **Coin Roll**: a radius-46 coin rolls one lap around the outer `92px` perimeter at `620px/s` (hurts at most once).
  2. **Strongbox Persian (`vault_persian`, Heavy, Armoured)**: fires a `150px/s` `bullion_bar` (`ladder`) that shakes for `0.2s` before dropping `gold_coin` rungs every `110px` (6 drops, max 10 active coins per bar, skips drops within `60px` of the player; Elite zigzags both coins at `90` and `140px/s` onto alternating sides). Ace miniboss **Madam Tumbler** (*Keeper of the Combination*, `#D4AF5F`) fires **Double Ladder** (`±0.45 rad` in Phase 1, `±0.3 rad` in Phase 2, half-step offset). Ascension 6 trick **Lock-In**: a `300px` gold lockbox with a `90px` door facing arena center; walls hurt once at `60%` and shutting at `1.3s` hits anyone still inside.
  3. **Compound Korat (`vault_korat`, Sniper)**: holds `310–400px` and never flees if the player closes in; fires 3 `gold_coin` shots (`swell`) at `±0.42 rad` that stay radius `8` until `220px` (`190px` Elite) then grow `+0.4px` per px flown up to radius `75` with a thick dark rim and final-size preview ring. Ace Korat fires a second volley `0.9s` later turned by `0.21 rad`. Ascension 6 trick **Balance Due**: twin beams swing inward from `55°` to stop `48px` either side of the locked player position (clamped to `>= 120px` distance), holding `0.5s` so standing still stays safe.
- **Whole-volley limit guardrails**: added `canFitKinematicVolley` (`recall: 15`, `ladder: 4`, `swell: 9`) so volleys that do not fit fly entirely straight instead of mixing trajectories. All three block the `ricochet_walls` bounty and remain chaff-clearable (`ORD-R2`); `recall` also downgrades under `bulletsReturn`.
- **Squad count (`extraLight`)**: dropped the tentative `extraLight: -1` after benchmarking showed the pack was already gentler than magma cats with `-1`, and matched magma skirmishes closely without it.
- **Boss tie-in deferred**: Phase 2 Treasury Dial recall coins and Phase 3 growing bar on `boss_vault_king` remain a separate follow-up change per the spec.

## Reasoning & Trade-offs
- Giving each shot a distinct silhouette (round coin with pale recall thread, long bullion rectangle, dark-rimmed growing coin with target ring) keeps gold-on-gold combat readable without departing from the Treasury palette.
- Dropping `extraLight: -1` kept Act 2 Asc 3 skirmish hull loss within `+1.3%` of magma cats while keeping Elite fights slightly softer to offset the Vault King boss's high hull toll (`34%` max hull in `run-sim`).
- Adding `vault_munchkin`, `vault_persian`, and `vault_korat` painted sprites with articulated keyframes preserves 100% animated combat sprite coverage (`46/46`).

## Rejected Alternatives
- **Keeping `extraLight: -1`**: left Act 2 Asc 0/3 skirmishes `47%–71%` below magma hull loss (`3.6` / `4.5` vs `6.8` / `15.8`) and Elites `54%–72%` below (`8.3` / `25.5` vs `29.7` / `55.5`).
- **Per-bullet kinematic cap fallback**: would produce misleading mixed volleys where half a fan recalls or swells while the other half flies straight.
- **Capping Korat swell at radius 60 upfront**: kept radius `75` first since peak bullet density stayed `<= 48` and Korat damage share stayed balanced (`22%–35%` in multi-cat waves).

## Verification & Revisit Triggers
- **Headless pack comparison** (Act 2 Skirmish & Elite, 16 flights each with drafted Act 2 builds, `SimPilot` reading all 3 kinematics and 3 tricks):
  - Skirmish Asc 0: Vault `4.6` hull / `32.9s` / peak `30` bullets vs Magma `8.6` hull / `31.2s` (`+5.5%` time).
  - Skirmish Asc 3: Vault `19.4` hull (`+1.3%`) / `42.9s` (`+5.0%`) / peak `30` bullets vs Magma `19.1` hull / `40.9s`.
  - Elite Asc 0: Vault `11.4` hull / `66.2s` / peak `45` bullets (damage split: Persian `35.2%`, Korat `34.1%`, Munchkin `30.8%`).
  - Elite Asc 3: Vault `35.7` hull / `67.0s` (`+8.4%`) / peak `48` bullets (damage split: Persian `35.0%`, Korat `27.8%`, Munchkin `13.5%`).
- **`npm run run-sim`** (balance `1.18.51`, 200 draft runs + 80 combat runs + 30 fresh-chart runs): all invariants passed, `0` stalls, `0` NaN, `20/30` fresh-chart wins; kinematic telemetry logged `vault_korat.shot.swell: 257`, `vault_munchkin.shot.recall: 168`, `vault_persian.shot.ladder: 17`.
- **Revisit** if hand-play finds two Korats at radius `75` visually crowded (cap at `60` and narrow fan), if Korat + Persian pairing feels unfair (gate Persian ladder while a Korat winds up), or when implementing the `boss_vault_king` tie-in.
