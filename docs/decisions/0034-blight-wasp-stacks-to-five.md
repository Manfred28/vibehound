# 0034 — Blight Wasp Stacks to Five

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.27`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/bulletHit.ts`, `src/game/ordnance/corrosiveStatus.ts`, `src/game/ordnance/moduleCatalog.ts`

## Context & Observed Data
- A hidden rule stopped Blight Wasp at 2 Corroded stacks (3 with Alkahest Catalyst) when its darts carry 1 acid. `0033` cut Wasp+ to 1 acid, which put it under that rule.
- The player expected acid to keep adding up and asked for the rule to go.

## Decision
- Blight Wasp has no stack limit of its own. Every hit adds 1 stack, up to the usual 5.
- The dart and acid cuts of `0033` stay.

## Reasoning & Trade-offs
- One rule for all acid is easier to read than a limit no other weapon has.
- Wasp+ needs 5 hits instead of 1 volley for its full `+75%`. That favours long fights: light cats die before it counts, bosses do not.

## Rejected Alternatives
- Keeping the limit and explaining it on the card: a special case to learn for one gun.

## Verification & Revisit Triggers
- A test flies single darts at a boss: 1, 2, 3, 4, 5 stacks.
- No simulator run. Expect some of the `0033` cut to come back, most of all on bosses.
- **Revisit Triggers**: Wasp+ pulls well ahead of Homing Wasp+ on bosses again.
