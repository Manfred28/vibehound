# 0050 — Phase 8: Rare Living Guns (Cryo-Spire, The Big One, Queen Wasp)

- **Date**: 2026-12-27
- **Balance Version**: `1.18.40`
- **Status**: Implemented

## Decisions
1. **Shared Living Weapon Engine** (`src/game/ordnance/livingWeapons.ts`):
   - Only one instance of each rare weapon is active at a time (`world.livingWeapons`, cleared by `clearWorldPools`).
   - Subsequent casts feed it (`damage * shots * relayPower`), batched within `0.12s` into a single pulse/dive/deposit for clarity and frame-rate stability.
   - Volley falloff does not apply to feeds; Tail Gun and Wing Guns never feed; Double-Stamped feeds twice.
2. **Three Rare Guns**:
   - **Cryo-Spire** (`cryo_spire`, `0.70/0.62s`, `20/27` dmg, Chart `P32`): Leaves the common pool. Feeding pulses Chill to everything in its field and grows radius `+6%` (cap `+80%`, drains `15%/s`, melts after `4s` unfed). Allied shots passing through gain `+1` Chill and `+30%` damage once each. Never touches enemy bullets (`ORD-R2`).
   - **The Big One** (`big_mine`, `0.80/0.70s`, `34/45` dmg, Chart `P02`): Feeding adds damage and `+8px` radius (`130` → `240px`, max 12 feeds). Self-grows `+20%/s` for 5s, absorbs allied shots for `+50%` of their damage, drains `8%/s` above base after `3s` unfed, arms in `0.4s` when an enemy enters `84px`, and triggers On-Hit and On-Expire on detonation.
   - **Queen Wasp** (`queen_wasp`, `0.55/0.48s`, `16/21` dmg, Chart `P35` **The Hive**): Hunts all fight, stings autonomously at `40%` every `0.6s`, dives immediately on feed, gains drones on kill (max `6`/`8`, `+8%` dive each; 1 leaves every `8s` without a kill).
3. **Drop & Fusion Rules** (`draftPool.ts`, `useRoguelikeRun.ts`):
   - Excluded from normal crates, rerolls, and Bazaar; cannot fuse (`+` comes from Hangar forge).
   - Offered via `rollRareModuleOffer` (`20%` chance at Ace Elites replacing 1 of 3 cards, and `20%` chance after Act 1 & Act 2 bosses as an extra optional card), tracked in `RunState.offeredRareIds` so a rare never repeats in the same run.
