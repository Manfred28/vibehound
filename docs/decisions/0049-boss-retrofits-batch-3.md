# 0049 — Phase 7c: Boss Retrofits Batch 3 (Double-Stamped, Roll-Dump, Pinball Breech)

- **Date**: 2026-12-27
- **Balance Version**: `1.18.39`
- **Status**: Implemented

## Decisions
Completes the 20-retrofit pool:
1. **Double-Stamped** (`double_stamped`, slot-based):
   - Gun in collared chamber: queues a non-recursive echo `0.12s` later at `70%` power (`doubleStampedEcho`).
   - Modifier or multicast: applies twice (`scale = 1`; Burst Clock `2→3`, `+ 3→5`).
   - Trigger: fires the payload a second time `0.07s` later at `60%` power sharing the same relay charge (`doubleStampedTrigger`).
   - Link cards: unaffected (count once).
2. **Roll-Dump** (`roll_dump`):
   - Slows normal barrel firing by `35%` (`globalFireRateMult *= 0.65`).
   - Every Barrel-Roll fires all barrel blocks at once when an enemy is in the arena (at most once per `0.6s`) and enforces a `0.6s` minimum interval between rolls in `barrelRoll.ts`.
3. **Pinball Breech** (`pinball_breech`):
   - Adds `+2` bounces, `+12°` spread, `0.8x` shot speed, `1.4x` flight lifetime/range, and `+10%` damage per wall bounce up to 3 stacks (`b.pinballStacks`) in `bulletCollisions.ts`.
