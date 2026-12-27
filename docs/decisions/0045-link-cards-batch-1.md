# 0045 — Phase 5b: First Three Link Cards (Counterweight, Y-Pipe, Hand-Me-Down)

- **Date**: 2026-12-27
- **Balance Version**: `1.18.35`
- **Status**: Implemented

## Context
Link cards live in the gap between two guns and change how the two halves of a chain interact, rather than acting as blanket single-gun buffs.

## Decisions
1. **Offering & Unlock** (`draftPool.ts`, `chartPages.ts`):
   - Link cards (`bp.link === true`) are only eligible once the run owns at least two guns, and at most one link card can appear per crate.
   - Priced at `60` scrip and unlocked via new Sheet 2 Chart page `P34` (**Pipework**).
2. **Counterweight** (`counterweight`):
   - Works in any gap between two guns (with or without a trigger).
   - Doubles `fireIntervalSec` on the gun(s) before it (doubling recharge too when the prior gun is a payload) and multiplies the next gun's damage by `1.8x` (`+` `2.2x`).
   - `describeCounterweightWarning` flags non-recharging triggers (`On-Crit`, `On-Kill`, `On-Shatter`) in the dock: `"<Trigger> does not recharge, so this costs damage."`
3. **Y-Pipe** (`y_pipe`):
   - Requires a trigger in the gap and two guns after it with no trigger between them; otherwise flagged idle.
   - Splits the trigger across both guns at `60%` (`+` `75%`) power each (`fanOut = 2`, `rejoin = true`), so any downstream trigger listens to both branches.
4. **Hand-Me-Down** (`hand_me_down`):
   - Requires a trigger link in the gap; adds `+15%` (`+` `+22%`) payload damage per remaining pierce and bounce on the firing shot (capped at 8).
   - Wired through `fireTriggerPayload(..., spare)` from bullet hits/bounces/flight/pulses/expire (before pierce is spent on the first hit) and beam `node.pierce + node.bounces`.
