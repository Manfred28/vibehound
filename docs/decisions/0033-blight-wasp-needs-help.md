# 0033 — Blight Wasp Needs Other Acid

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.26`
- **Status**: `Accepted`; the 2-stack limit is superseded by `0034`
- **Affected Files**: `src/game/ordnance/moduleCatalog.ts`

## Context & Observed Data
- A player reported Blight Wasp as far too strong. Their two runs with Blight Wasp+ killed the Act 2 boss in 11–12s.
- One upgraded volley was 3 darts of 2 acid each, enough for all 5 Corroded stacks. The payoff module reached its full `+75%` with no enabler.
- Both tiers out-damaged Homing Wasp and Rivet Bolt in the same barrel.

## Decision
- Darts per shot: `2 → 1`, upgraded `3 → 2`.
- Upgraded acid per dart: `2 → 1`, the same as the base version.
- With 1 acid, the existing self-priming limit applies to both tiers: alone it stops at 2 stacks (3 with Alkahest Catalyst's Boil), so Wasp+ gets `+30%` by itself. The cards say so.

## Reasoning & Trade-offs
- A payoff should need its element. The full bonus still exists for barrels that bring other acid.
- Damage per dart, fire rate and homing are unchanged, so multicasts and links still work well with it.

## Rejected Alternatives
- Acid cut alone: Wasp+ still dealt 261 DPS, against 188–193 for Homing Wasp+.
- Cutting only the upgraded darts: the base version would have stayed well above its peers.

## Verification & Revisit Triggers
Test pilot, 20 fights each. Act 2, Ascension 0, `rapid_breech` + `armor_shredder` + `twin_barrel` + the gun, no relics. DPS on boss / elite:

| Gun | Before | After |
| --- | --- | --- |
| Blight Wasp | 151 / 150 | 111 / 109 |
| Homing Wasp | 119 / 120 | – |
| Rivet Bolt | 127 / 90 | – |
| Blight Wasp+ | 314 / 317 | 217 / 214 |
| Homing Wasp+ | 188 / 193 | – |
| Rivet Bolt+ | 204 / 149 | – |

- Measured before `0032` changed blast damage. No full `run-sim` or `flight-sim` before/after was run.
- `alkahest_catalyst` + `vitriol_ampoule` + `rapid_breech` + Blight Wasp+ won 100% → 65% against the Act 2 boss.
- **Revisit Triggers**: acid barrels or the Moth fall behind in telemetry, or flight logs that hand out Blight Wasp (C3, and the Moth's crew set) become too hard.
