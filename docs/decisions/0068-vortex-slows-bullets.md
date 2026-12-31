# 0068 — Gravity Vortex really slows enemy bullets

## Metadata
- **Date**: `2026-12-31`
- **Game/Balance Version**: `1.18.59`
- **Status**: `Accepted`
- **Affected Files**: `src/game/engine/hazardsSystem.ts`, `src/game/world/constants.ts`, `src/game/chainCompiler.ts`, `src/game/types.ts`

## Context & Observed Data
- The card says a Gravity Vortex "slows enemy bullets to 65% speed". The number was compiled into the gun (`vortexBulletSlow`), but nothing read it, so bullets crossed a vortex at full speed.

## Decision
- An enemy bullet whose centre is inside an open vortex lives at `0.65x` time (`VORTEX_BULLET_SLOW`). Overlapping vortices slow it once, and it is back to full speed as soon as it leaves (`ORD-R2`).
- Its whole clock slows, not just its speed. Waves, turns, brakes and range keep their shape, so a vortex never redirects a bullet or ends it early.
- The unused `vortexBulletSlow` field is gone. Base and `+` slow alike.

## Rejected Alternatives
- **Scaling velocity**: curved shots would bend differently inside, and slowed bullets would fizzle before their usual range.

## Verification & Revisit Triggers
- `run-sim -- --runs 30`: the same wins for all four planes at Ascension 0 and 3. Few of those runs lean on a vortex.
- Terrier starting with `rapid_breech` + `gravity_vortex`, 160 runs per cell on the same seeds:

| Ascension | Wins before | Wins after |
|---|---|---|
| 0 | 57 | 45 |
| 3 | 16 | 26 |
| Both | 73 | 71 |

- No clear change in wins. Hull lost per fight fell from 18.9 to 18.3 and from 25.3 to 24.2 (110 of the 160 runs). The test pilot does not know about the slow, so a player should gain more.
- `engine-trace`: identical without a vortex.
- **Revisit** if a barrel that keeps several vortices open makes bosses too safe in hand-play.
