# 0038 — Build Lab Extensions (Phase 0)

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.30`
- **Status**: `Accepted`
- **Affected Files**: `scripts/buildLab.ts`, `scripts/lib/labBuilds.ts`, `scripts/lib/labWorker.ts`, `src/game/__tests__/buildLab.test.ts`, `docs/VERIFICATION_RULES.md`

## Context & Observed Data
- PR 53 added `npm run build-lab` for plain barrels, but could not evaluate airframe retrofits, relics, Wing Reserve builds, squad arrival wards, squad hull damage, or whether a module's best slot actually varies across drafted barrels.
- Phases 1–8 of the build overhaul depend on measuring retrofits, relics, link cards, arrival wards, and known outlier builds consistently.

## Decision
- Added CLI augments to `scripts/buildLab.ts` and `scripts/lib/labWorker.ts`: `--retrofits a,b`, `--relics x,y`, `--reserve "heavy_brass+ tri_fan"`, `--retrofit-slot id=slot` (ready for Phase 7 slot-based retrofits), and `--squad-ward 0.8`. The reference barrel always flies without augments or patches.
- Added a `hull lost` column (`stageDamageTakenHull` averaged over squad flights; hull is refilled each frame so this counts hits, not deaths).
- Added `--sweep retrofits` and `--sweep relics`: flies the reference, all themed builds, and the 8 strongest hunt builds with each item and prints gain over the same build without it, peak ratio against the unaugmented reference, and mean squad hull delta.
- Added `--best-slot <module>`: drafts 60 seeded barrels per tier with `rollModuleDraftChoices` and `pickBestDraftChoice`, ranks legal slots by `estimatedDps`, flies the best 3, middle, worst, and six fixed placement rules (`first slot`, `last slot`, `first gap`, `last gap`, `before strongest gun`, `before last gun`), and fails any card whose best slot is found by a fixed rule in more than 60% of barrels or beats the middle slot by less than 15%.
- Added four named regression builds printed on every run: `flak-pincer` (early), `ring pincer` (mid), `ring saw` (late), and `rivet bounce` (late).

## Rejected Alternatives
- Running `--best-slot` on `estimatedDps` alone without flying the real engine: fast, but misses runtime interactions (orbit, bounce, homing, volley overlap). Flying only boss seeds (`HUNT_SEEDS`) keeps 60 barrels per tier under 40 s while measuring real DPS.

## Verification & Baseline Sweep (`--sweep retrofits`)
- `npm run lint`, `npm test` (432 tests, including 6 in `buildLab.test.ts`), and `npm run build` all pass.
- `--best-slot heavy_brass --tier mid`: `first slot` hits `72%` (`43/60`), `before strongest gun` hits `65%` (`39/60`), best vs middle is `1.00x` => `FAIL (blanket buff)`, as expected for a plain damage modifier.
- Full `npm run build-lab -- --sweep retrofits` on the 10 existing retrofits at Ascension 0 (pre-Phase 1, `1.18.30`):

### Early (Act 1, 4 slots)
| Retrofit | Ref | Median | Min | Max | Biggest gain on | Peak | Hull Δ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `overclocked_barrel` | 1.36x | 1.22x | 0.82x | 1.61x | fire | 5.4x | +1 |
| `echo_breech` | 1.29x | 1.15x | 0.98x | 1.50x | crit | 5.3x | 0 |
| `long_breech` | 1.31x | 1.13x | 0.88x | 1.44x | fire | 5.0x | 0 |
| `tail_gun` | 1.07x | 1.02x | 0.78x | 1.43x | frost | 4.8x | 0 |
| `capacitor_breech` | 1.10x | 1.04x | 0.94x | 1.28x | crit | 4.6x | +1 |
| `looping_feed` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 4.5x | 0 |
| `twin_breech_split` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 4.5x | 0 |
| `welded_free_relay` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 4.5x | 0 |
| `master_chamber` | 1.00x | 1.00x | 0.97x | 1.00x | reference | 4.5x | 0 |
| `wing_guns` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 4.5x | 0 |

### Mid (Act 2, 6 slots)
| Retrofit | Ref | Median | Min | Max | Biggest gain on | Peak | Hull Δ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `tail_gun` | 0.98x | 1.00x | 0.96x | **2.04x** | orbit | 6.3x | 0 |
| `overclocked_barrel` | 1.17x | 1.23x | 1.14x | 1.61x | orbit | 7.6x | 0 |
| `echo_breech` | 1.17x | 1.09x | 1.02x | 1.46x | orbit | 6.4x | +1 |
| `master_chamber` | 1.00x | 1.00x | 1.00x | 1.41x | hunt #4 | 7.0x | 0 |
| `capacitor_breech` | 1.04x | 1.01x | 0.99x | 1.25x | crit | 6.3x | 0 |
| `long_breech` | 1.10x | 1.09x | 0.99x | 1.18x | lightning | 6.9x | 0 |
| `looping_feed` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 6.3x | 0 |
| `welded_free_relay` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 6.3x | 0 |
| `wing_guns` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 6.3x | 0 |
| `twin_breech_split` | 0.21x | 0.25x | 0.12x | 0.85x | frost | 0.9x | +5 |

### Late (Act 3, 8 slots)
| Retrofit | Ref | Median | Min | Max | Biggest gain on | Peak | Hull Δ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `overclocked_barrel` | 1.24x | 1.23x | 1.18x | 1.31x | orbit | 10x | 0 |
| `capacitor_breech` | 1.11x | 1.03x | 1.00x | 1.26x | crit | 9.6x | 0 |
| `tail_gun` | 1.01x | 1.01x | 0.97x | 1.25x | hunt #4 | 9.9x | 0 |
| `echo_breech` | 1.13x | 1.10x | 1.00x | 1.20x | hunt #4 | 9.2x | 0 |
| `long_breech` | 1.07x | 1.11x | 1.05x | 1.19x | hunt #4 | 9.7x | 0 |
| `master_chamber` | 1.00x | 1.00x | 1.00x | 1.12x | mines | 8.6x | 0 |
| `looping_feed` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 8.6x | 0 |
| `welded_free_relay` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 8.6x | 0 |
| `wing_guns` | 1.00x | 1.00x | 1.00x | 1.00x | reference | 8.6x | 0 |
| `twin_breech_split` | 0.28x | 0.24x | 0.08x | 0.76x | acid | 1.3x | +1 |

### Notable Observations
- **`tail_gun` on Act 2 `orbit` (2.04x)**: backward-fired orbit shots still circle the plane and hit the boss, doubling DPS on an orbit barrel (above the 1.8x target gain for retrofits).
- **Pre-Phase 1 peaks (>6x)**: baseline Act 2 and Act 3 hunt builds already sit at `6.3x` and `8.6x` before retrofits, so `overclocked_barrel` pushes late peaks to `10x`. Re-run `--sweep retrofits` after Phase 1 brings baseline builds under `5x`.
- **Layout-dependent retrofits (`twin_breech_split`, `looping_feed`, `welded_free_relay`, `wing_guns`)**: standard wired barrels have no trailing modifiers, no unlinked S2→S3 pair, empty Wing Reserve, and a single chain (which `twin_breech_split` halves into an under-supplied A/B split, dropping DPS to `0.21–0.28x`). Phase 7's `rollAirframeRetrofitChoices` filtering will keep dead/harmful retrofits off barrels that cannot use them.
- **Revisit Triggers**: re-run `--sweep retrofits` after Phase 1 (outlier cap) and Phase 7 (new retrofits + `rollAirframeRetrofitChoices` filtering).
