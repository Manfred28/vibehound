# 0047 — Phase 7a: Boss Retrofits Groundwork & First Batch (Full Salvo, Forked Trigger, Clockwork Wingman)

- **Date**: 2026-12-27
- **Balance Version**: `1.18.37`
- **Status**: Implemented

## Decisions
1. **Slot-Based Retrofit Groundwork**:
   - Added `BarrelState.retrofitSlots?: Partial<Record<RetrofitId, number>>` (initialized in `createStarterBarrel`) and `AirframeRetrofitDef.slotBased?: boolean`.
   - Added `isRetrofitEligible` and `pickDefaultRetrofitSlot` in `airframeRetrofits.ts` so `rollAirframeRetrofitChoices` filters out clashing or no-op retrofits (e.g., `full_salvo` vs `twin_breech_split`, `forked_trigger` needing triggers, `clockwork_wingman` needing `>= 2` chains).
   - `PinnedBarrelDock.tsx` displays a gold collar badge (`★`) on collared chambers, and Hangar's `moveTuneUp` moves gold collars alongside tune-ups.
2. **Full Salvo** (`full_salvo`):
   - Merges all alternating root chains into a single simultaneous volley at `longestReload * 1.15`.
   - Grants `+20%` damage to all root guns when the barrel contains no triggers (absorbing the Direct-Fire concept). Preserves Alternator swap bonuses across salvos.
3. **Forked Trigger** (`forked_trigger`):
   - Every trigger fires all guns up to the next trigger at `75%` power each (single-gun links stay at `100%`), with only the last gun carrying downstream triggers.
   - Coexists with **Y-Pipe**: when paired in the same gap, fires all guns up to the next trigger at `75%` (`Y-Pipe+` `85%`) each and rejoins all of them onto the next trigger.
4. **Clockwork Wingman** (`clockwork_wingman`, slot-based):
   - Moves the collared gun chain off the main barrel onto an autonomous brass drone (`src/game/ordnance/wingman.ts`) firing at `80%` power with a `0.35s` minimum reload, aiming at the nearest enemy within `620px`.
   - Never removes the only chain from the plane, and never increments `world.volleyCount` (so Metronome, Capacitor, Echo, and Palindrome ignore its shots).
