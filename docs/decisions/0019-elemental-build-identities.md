# 0019 — Elemental Build Identities

## Metadata
- **Date**: `2026-12-25`
- **Game/Balance Version**: `1.18.7`
- **Status**: `Accepted`
- **Affected Files**: `src/game/chainCompiler.ts`, `src/game/ordnance/{moduleCatalog,cryoStatus,chargeStatus,enemyDamage}.ts`, `src/game/engine/enemyUpdate.ts`

## Context & Observed Data
Automated pilots flew matched barrels (same random filler modules, base modules, no relics, Ascension 0) before the change:

| Build | Boss kill time | Died to boss |
| --- | --- | --- |
| Acid | 14s | 0% |
| Kinetic / Fire | 30s | 1% |
| Cryo | 54s | 27% |
| Lightning | 64s | 28% |

Causes:
- **Acid**: every acid shot had Alkahest Catalyst's Boil and a doubled tick rate. Blight Wasp multiplied its 2 darts by a swarm of 3.
- **Lightning**: Charge and chains did nothing without a second enemy in range; the lone-target bonus had been reset to 0.
- **Cryo**: Chill had no effect until Freeze, bosses never Freeze, and On-Shatter Relay therefore almost never fired on them.

## Decision
- **Acid**: early Boil and faster ticks need Alkahest Catalyst. Blight Wasp fires 2 darts (3 upgraded), damage `16/21 → 13/17`, bonus vs Corroded scales to the advertised `45% / 75%` at 5 stacks.
- **Lightning**: chaining shots with nothing to jump to arc back for `45%` of the hit. Discharge stacks with no neighbour hit the source for the usual `35%` of the crit each. Ball Lightning zaps deal `0.45x → 0.95x`.
- **Cryo**: Brittle adds `+8%` damage taken per Chill stack and `+64%` while Frozen or Frostbound. Chill slows non-bosses `8%` per stack again. Targets immune to another Freeze or Frostbound keep full Chill. On-Shatter Relay also fires on hits against Frozen or Frostbound targets. Glacial Pincer damage `24/34 → 30/42`.

## Reasoning & Trade-offs
- Each element pays out differently (see `ORDNANCE_RULES` item 7) instead of all receiving flat damage.
- Cryo is meant to deal the least damage because it slows and freezes, but no more than about 25% less.
- Lightning stays weaker on bosses than in crowds on purpose.

## Rejected Alternatives
- Restoring only the old Chill slow and Frostbound fire-rate cut: fights were no shorter, and four bosses were unaffected.
- Raising every weak build to Acid's old level: bosses would die in about 15s.

## Verification & Revisit Triggers
Damage dealt after the change, against the average of the four non-Cryo builds (100). "Full" barrels mix in each element's second weapon; "focused" ones use one weapon and one matching modifier.

| Build | Skirmish full / focused | Elite full / focused | Boss full / focused |
| --- | --- | --- | --- |
| Cryo | 83 / 85 | 74 / 82 | 94 / 90 |
| Fire | 88 / 93 | 88 / 93 | 96 / 97 |
| Acid | 111 / 100 | 115 / 100 | 116 / 98 |
| Lightning | 103 / 106 | 96 / 104 | 80 / 95 |
| Kinetic | 98 / 102 | 101 / 104 | 108 / 110 |

- `npm run run-sim -- --runs 50`: Swift (starts with Arc Spark) wins `72% → 90%` at Ascension 0 and `50% → 74%` at Ascension 3. Terrier stays near 90%.
- **Revisit** if player telemetry disagrees with the pilots, or when upgraded modules and element relics are measured; neither was covered here.
