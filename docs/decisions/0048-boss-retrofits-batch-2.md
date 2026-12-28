# 0048 — Phase 7b: Boss Retrofits Batch 2 (Sympathetic Breech, Two-Way Manifold, Wing Rack, Prismatic Chamber)

- **Date**: 2026-12-27
- **Balance Version**: `1.18.38`
- **Status**: Implemented; Prismatic Chamber's cycle replaced by `0058`

## Decisions
1. **Sympathetic Breech** (`sympathetic_breech`): Linked payload guns inherit the directly-prior carrier's own non-link modifiers — full pierce, bounce, homing, and elements; half of damage, crit, shred, and status bonuses; no fire rate, no multicasts. Tracked by slot so no modifier applies twice to the same gun.
2. **Two-Way Manifold** (`two_way_manifold`): Non-link modifiers immediately after a gun also boost that gun at full utility/crit/rate and `60%` of damage bonuses (no multicasts, no link cards; mutually exclusive with `master_chamber`).
3. **Wing Rack** (`wing_rack`): Reserve modifiers and multicasts boost every root gun (`depth === 0`) at half strength (`scale = 0.5`), with elements at full strength, at most `+1` extra shot in total, and no Ring Volley.
4. **Prismatic Chamber** (`prismatic_chamber`, slot-based): Sets `isPrismatic = true` on the collared chamber's gun, cycling fire → frost (2 Chill) → acid (2 Acid) → lightning (Charge + 1 chain) per volley in `emitCastNode`, and unlocks all elemental payoffs in `draftPool.ts`.
