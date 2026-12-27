# 0039 — Rein In Outliers and Fix Burst Clock (Phase 1)

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.31`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/volleyFalloff.ts`, `src/game/ordnance/emitCast.ts`, `src/game/ordnance/emitBullets.ts`, `src/game/ordnance/emitBeam.ts`, `src/game/ordnance/cryoOrdnance.ts`, `src/game/ordnance/bulletHit.ts`, `src/game/ordnance/blastHit.ts`, `src/game/ordnance/bulletFlight.ts`, `src/game/ordnance/bulletTriggers.ts`, `src/game/ordnance/bulletCollisions.ts`, `src/game/ordnance/detonations.ts`, `src/game/ordnance/zones.ts`, `src/game/ordnance/relayCharge.ts`, `src/game/ordnance/moduleCatalog.ts`, `src/game/chainCompiler.ts`, `src/game/world/*`, `src/game/glossary.ts`, `src/game/challenges/flightLogs.ts`, `src/game/version.ts`

## Context & Observed Data
- Four outlier shapes broke past the 5x ceiling in `build-lab`: `flak-pincer` (`6.8x` early), `ring pincer` (`6.3x` mid), `ring saw` (`8.6x` late), and `rivet bounce` (`8.0x` late).
- `Burst Clock` did nothing when placed on a linked payload (`fireTriggerPayload` and `launchCarriedOrbiters` ignored `burstRepeats`), while still applying its damage penalty.
- `Blight Wasp` (`1.8x` alone) sat above the single-gun band while `Flak Canister` (`0.4–0.6x`), `Gravity Vortex` (`0.4–0.8x`), and Act 2 `orbit` (`0.6x`) sat below it.

## Decision
1. **Burst Clock on linked payloads (`1.1`)**: `fireTriggerPayload` and `launchCarriedOrbiters` queue `burstRepeats - 1` delayed casts (`0.07s` apart) in `world.delayedMythicCasts`, sharing the first cast's `relayPower` without spending charge again, propagating `rootShotId`, and skipping orbiter repeats if `orbitCarrier` is no longer active.
2. **Glacial Pincer clap (`1.2`)**: lowered `pincerClapBonusMult` from `1.35 / 1.55` to `0.80 / 0.92`, lowered the floor in `detonateGlacialPincerClap` from `0.85` to `0.5`, and added per-cast repeat clap falloff (`35%` after the first clap from the same cast on the same enemy, keyed on `world` by `rootShotId`, `pincerCastId`, and `enemyId`).
3. **Volley falloff (`1.3`)**: added `src/game/ordnance/volleyFalloff.ts` (`getVolleyPower`). After 12 hits from one `rootShotId` on the same enemy, further hits deal `35%`. Counters live on `EngineWorldState`, are cleared by `clearWorldPools`, and prune 6 s after a root's last hit. Applied in `bulletHit.ts`, `blastHit.ts`, and `detonateGlacialPincerClap`, and propagated `rootShotId` through `emitBeam.ts`, `zones.ts`, `fireZoneExpireTriggers`, `detonations.ts`, and `bulletCollisions.ts`. Added `Crowded Hits` to `src/game/glossary.ts`.
4. **On-Bounce recharges (`1.4`)**: added `on_bounce` to `RechargingTrigger` with its own floor `ON_BOUNCE_MIN_POWER = 0.4`, raised `on_bounce_trigger` power from `0.9 / 1.1` to `1.2 / 1.5`, and added `on_bounce: 1.3` to `RECHARGING_LINK_RATE` in `chainCompiler.ts`.
5. **Post-bounce homing (`1.5`)**: `applyBulletHoming` returns early when `b.hasBounced` is true; updated Homing Vane card text.
6. **Single guns & Orbit Gimbal (`1.6`)**:
   - `Blight Wasp`: `12 / 15` → `10 / 12` damage.
   - `Flak Canister`: `10 / 13` → `14 / 18` damage, `24°` → `18°` spread.
   - `Gravity Vortex`: `18 / 25` → `24 / 33` damage.
   - `Orbit Gimbal`: `+30% / +55%` → `+45% / +70%` around the plane.
   - Retuned `C12` Mottle `bossHull` (`0.65` → `0.55`) to offset the Blight Wasp reduction.

## Rejected Alternatives
- Weakening repeat hits of the same projectile (`0.5–0.7` per hit): left `ring saw` near `6x` while hurting plain Sawtooth builds.
- Simple per-bounce falloff without recharge on `on_bounce_trigger`: left the strongest bounce builds above `7x`.

## Verification & Revisit Triggers
- `npm run lint`, `npm test` (57 files, 437 tests including `phase1Outliers.test.ts`), and `npm run build` all pass.
- **`npm run build-lab`** (`1.18.31`, Ascension 0):
  - **Regression builds**:
    - Early `flak-pincer`: **2.5x** (was `6.8x`)
    - Mid `ring pincer`: **2.9x** (was `6.3x`)
    - Late `ring saw`: **4.4x** (was `8.6x`)
    - Late `rivet bounce`: **4.0x** (was `8.0x`)
  - **Single guns alone** (ratio to middle gun, Act 1 / 2 / 3):
    - `blight_wasp`: **1.4x / 1.4x / 1.6x** (was `1.8x / 1.8x / 1.8x`)
    - `flak_canister`: **0.6x / 0.9x / 0.7x** (was `0.4x / 0.6x / 0.4x`)
    - `gravity_vortex`: **1.0x / 0.8x / 0.5x** (was `0.8x / 0.6x / 0.4x`)
  - **Act 2 `orbit` themed build**: **0.8x** (up from `0.6x`, no longer flagged `WEAK`).
  - **Hunt ceilings**: Early **3.3x**, Mid **3.9x**, Late **5.3x** (`SHOCK · RIME · x2⁺ · +CRIT⁺ · HOMING · BURST⁺ · BURN+⁺ · FROST⁺`, a 1-gun 3-element stack; second-highest is `4.9x`). Watch multi-element 1-gun stacks when implementing Phase 6 (`Lone Wolf`).
- **`npm run run-sim`**: 200-run draft invariants pass (`DeadDraft@N3 1.00%`), 0 stalls across 80 real-engine runs, `29/30` fresh-chart wins. Win rates: Ascension 0 `70%` (`terrier 100%`, `broadhead 70%`, `swift 30%`, `moth 80%`), Ascension 3 `47.5%` (`terrier 50%`, `broadhead 70%`, `swift 30%`, `moth 40%`).
- **`npm run flight-sim`**: `C1` (`71% / 93%`), `C4` (`64%`), `C3` (`31%`), `C12 Mottle` (`15%`, up from `7%` after `bossHull` retune).
- **Revisit Triggers**: multi-element 1-gun stacks with `Lone Wolf` (Phase 6) exceeding `6x`, or Act 2 `frost` / `acid` themed builds (`0.8x` borderline) dropping below `0.8x`.
