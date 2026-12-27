# 0044 — Phase 6: Lone Wolf Relic

- **Date**: 2026-12-27
- **Balance Version**: `1.18.34`
- **Status**: Implemented

## Context
Single-gun barrels have no trigger chains to optimize, so their slot order rarely matters beyond basic modifier legality. **Lone Wolf** rewards committing to a single-gun barrel by boosting the module placed directly before the lone gun, creating a meaningful ordering choice (which modifier or multicast to place adjacent to the gun) without inflating the ceiling past `6x`.

## Decisions
1. **Relic Definition** (`src/game/relics/relicCatalog.ts`, `relicOffers.ts`, `chartPages.ts`, `RelicIcon.tsx`, `relicLore.ts`):
   - `lone_wolf` (`bucket: 'barrel_order'`, price `110`, in `STARTING_RELICS`).
   - `isRelicUsable`: requires exactly one projectile in the active barrel slots with a non-link modifier or multicast before it. Guns in the Wing Reserve do not disqualify it.
2. **Half-Strength Second Copy (`scale = 0.5`)** (`src/game/chainCompiler.ts`):
   - Full doubling (`scale = 1.0`) pushed `ring saw` from `4.4x` to `7.3x` and top 1-gun multi-element hunt builds to `8.4x` (because `thermal_overpressure+` directly before the gun stacks `+95%` vs burning and `1.2x` damage).
   - Per the Phase 6 fallback rule, `accumulateModifier` applies the second copy at `scale = 0.5` (`+50%` of additive bonuses, `Math.pow(mult, 0.5)` for multiplicative rates/penalties, rounded half for integer counts so Burst Clock goes `2 → 3` and `+ 3 → 4`).
   - `CastPlan.doubledSlotIndex` reports the boosted chamber so `PinnedBarrelDock.tsx` displays an amber `×1.5` badge on that slot.

## Build-Lab Results (Act 3 Late Tier, `--relics lone_wolf`)
- `scale = 1.0` (rejected): `ring saw` `7.3x`, top hunt `8.4x` / `8.0x` / `6.7x`.
- `scale = 0.5` (shipped):
  - `ring saw`: `5.8x` (vs `4.4x` without, `+32%`, under `6x`)
  - `rivet bounce` (2 guns): `4.0x` (unchanged)
  - Top hunt builds: `6.4x` (`SAW⁺`, ~`1.21x` over `5.3x` baseline), `6.1x` (`FROST⁺`), `5.0x` (`BLIGHT⁺`), `3.9x` (`FLARE⁺`)
  - All single-gun themed builds remain well within budget (`0.8x–2.3x`).
