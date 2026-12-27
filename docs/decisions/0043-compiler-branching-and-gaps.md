# 0043 — Compiler Branching and Gap Groundwork (Phase 5a)

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.33`
- **Status**: `Accepted`
- **Affected Files**: `src/game/chainCompiler.ts`, `src/game/chainReadout.ts`, `src/game/ordnance/relayCharge.ts`, `src/game/ordnance/gunFit.ts`, `src/game/engine/hudSnapshot.ts`, `src/game/types.ts`, `scripts/lib/barrelPolicy.ts`, `src/game/__tests__/phase1Outliers.test.ts`

## Context & Observed Data
- Link cards (Phase 5b/5c) and branching retrofits (Phase 7a `Forked Trigger`) require triggers to fan out to multiple guns, multiple active carriers to converge onto a shared payload, gap-scoped modifiers between guns, and relay recharge tracked per payload rather than per trigger slot.

## Decision
- Refactored `compileSequence` in `src/game/chainCompiler.ts`:
  - Replaced single `activeCarrier` with `activeCarriers: CastNode[]` so triggers bind every active carrier to the same payload node.
  - Added `fanOut`, `branchPower`, `rejoin`, and `fired` to `pendingTrigger`.
  - Added `gapEffects` collection for `bp.link` modules between guns, keeping `currentBlock.fireIntervalSec` synchronized when a gap closes.
- Keyed `world.relayFiredAt` by `trig.payload.sourceSlotIndex` in `relayCharge.ts` and `hudSnapshot.ts`, so fanned-out branches recharge independently and converging carriers share their payload's charge.
- Rewrote `estimateNodeCycleDamage` to traverse by depth and accumulate incoming hits per unique `CastNode`, counting shared payloads once with combined carrier hits.
- Updated `getBarrelChains`, `getAllTriggerLinks`, and `describeIdleModule` (`chainReadout.ts`), added `isLinkModule` / `modifierFitsGap` (`gunFit.ts`), and taught `optimizeBarrelOrder` (`scripts/lib/barrelPolicy.ts`) to try link cards in every gap between guns.

## Verification & Revisit Triggers
- `npm run engine-trace -- --compare /tmp/phase5a-base.json` — **exact zero diff** across all 4 traces (behavior-preserving refactor).
- `npm run lint`, `npm test` (58 files, 448 tests), and `npm run build` all pass.
- **Revisit Triggers**: Phase 5b/5c link cards and Phase 7a `Forked Trigger` will populate `gapEffects`, `fanOut`, `branchPower`, and `rejoin`.
