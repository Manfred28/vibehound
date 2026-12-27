# 0040 — Show Reload and Recharge (Phase 2)

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.31`
- **Status**: `Accepted`
- **Affected Files**: `src/game/chainCompiler.ts`, `src/game/chainReadout.ts`, `src/game/glossary.ts`, `src/game/types.ts`, `src/game/engine/hudSnapshot.ts`, `src/components/SceneShell.tsx`, `src/components/PinnedBarrelDock.tsx`, `src/components/BarrelCylinder.tsx`, `src/components/HudOverlay.tsx`, `src/game/__tests__/chainReadout.test.ts`, `docs/UI_UX_RULES.md`, `docs/ORDNANCE_RULES.md`

## Context & Observed Data
- Relay recharge (`0022`, `0026`, `0030`, `0039`) governs how hard linked payloads hit, but players could not see a gun's reload time on cards, how modifiers changed reload in the dock, what average power a link achieved, or when a linked chamber was recharging in flight.

## Decision
- Standardized two player-facing terms across cards, dock, and glossary: **reload** (how often a gun fires) and **recharge** (how long a linked gun needs to return to full power, half its reload).
- Extracted `computeLinkPowerStats` in `src/game/chainCompiler.ts` as the single source of truth shared by `estimateNodeCycleDamage` and `getLinkPower` in `src/game/chainReadout.ts`.
- Added a brass `Reload Xs` tag to projectile cards in `ModuleCard` (`SceneShell.tsx`), showing `+` reload on upgraded cards, and linked `reload` and `recharge` to `GLOSSARY` via `GlossaryText`.
- Added compiled reload display (with unmodified reload struck through when modified) to the gun inspection slip in `PinnedBarrelDock.tsx`.
- Added a brass `LinkPressureGauge` on the overhead pipe above each linked trigger with needle angle + color band (`>=80%` emerald/full, `40–79%` amber, `<40%` muted slate — never crimson), showing `Full` for non-recharging links and computed `%` for recharging links, plus a one-line numeric explanation when inspecting the link.
- Added `linkCharge?: Record<number, number>` to `HudSnapshot` (`hudSnapshot.ts`) at the existing HUD cadence, driving chamber drain/refill in `BarrelCylinder.tsx` (with static opacity dimming under `prefers-reduced-motion`).

## Rejected Alternatives
- Adding a prescriptive lesson line ("put slow gun first, heavy gun second"): rejected in favor of showing real numbers and letting players reason from the gauge and reload tags.
- Using crimson for low link power: rejected because crimson is reserved for enemy danger.

## Verification & Revisit Triggers
- `npm run lint`, `npm test` (including 5 new `getLinkPower` tests in `chainReadout.test.ts` covering single shot, multi-shot, Rapid Breech on payload, non-recharging link, and a 3-gun chain), and `npm run build` all pass.
- No gameplay or combat math changed.
- **Revisit Triggers**: Phase 5a (`activeCarriers` / branching pipes) will extend pipe gauges to multi-branch links.
