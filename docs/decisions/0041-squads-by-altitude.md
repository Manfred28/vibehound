# 0041 — Squads by Altitude (Phase 3)

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.32`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ascension.ts`, `src/game/engine/waveSpawner.ts`, `src/game/engine/enemySpawner.ts`, `src/game/engine/strayRelics.ts`, `src/game/runMap/nodeEncounters.ts`, `src/game/version.ts`, `src/game/__tests__/squadRules.test.ts`, `docs/META_RULES.md`, `docs/ENEMY_RULES.md`

## Context & Observed Data
- At Altitude 0 in Act 3, even the plain reference stack popped 80% of squad cats within 1.5 s of entering, while staggered 0.72 s spawns made strong builds wait for targets instead of facing a fuller formation.
- Raising squad hull alone slows weak builds much more than strong ones; combining early calling (`<=3` alive/announced), a short arrival ward (75% DR), and extra light cats/hull only at the top Altitudes gives squads breathing room without dragging ordinary builds past 45–60 s.

## Decision
- Added `getSquadRules(rank, act)` in `src/game/ascension.ts` (Acts 2 and 3 only; Act 1, bosses, flight logs, and rival ace duels never change):
  - **Altitudes 0–2**: early spawn (`<=3` alive or announced calls next queued cat after `0.15s`, keeping the `0.9s` edge warning), no arrival ward, no extra cats, `1.0x` squad hull.
  - **Altitude 3**: early spawn, `0.8s` arrival ward.
  - **Altitude 4**: early spawn, `0.8s` arrival ward, existing `+12%` hull (bosses too).
  - **Altitude 5**: early spawn, `1.0s` arrival ward, `+1` light cat per wave (except `armored_escort`), `+12%` hull.
  - **Altitude 6**: early spawn, `1.2s` arrival ward, `+2` light cats per wave (except `armored_escort`), `+25%` squad hull.
- `giveStrayRelic` (`strayRelics.ts`) keeps the longer of the arrival ward and the 4 s stray shield relic.
- Updated `SOLAR_CROWN_ASCENSIONS` copy for Altitudes 3, 5, and 6.

## Verification & Revisit Triggers
- `npm run lint`, `npm test` (58 files, 447 tests including `squadRules.test.ts`), and `npm run build` all pass.
- **`npm run build-lab -- --tier late --asc 3 --hunt 0`** (`1.18.32`):
  - `reference`: `34%` popped (down from `80%` at Alt 0), `22s` clear.
  - Themed builds: `fire` `35% / 19s`, `frost` `37% / 25s`, `acid` `24% / 22s`, `lightning` `53% / 18s`, `bounce` `62% / 16s`, `crit` `48% / 19s`, `orbit` `58% / 17s`.
  - Every single gun alone and linked stopped flagging `POPS SQUADS`.
- **`npm run run-sim -- --asc 0,1,2,3,4,5,6 --ledger`** (280 runs, 0 stalls):
  - Overall win rates across all 4 planes: Alt 0 **67.5%**, Alt 1 **60.0%**, Alt 2 **57.5%**, Alt 3 **60.0%**, Alt 4 **40.0%**, Alt 5 **37.5%**, Alt 6 **15.0%**.
  - Act 3 skirmish mean clear times: `28s` (Alt 3), `25s` (Alt 4), `32s` (Alt 5), `31s` (Alt 6) — well within 45 s / 60 s limits.
- **Revisit Triggers**: if Altitude 6 Act 2 skirmishes (`36` avg hull lost) prove too punishing for players, trim `extraLightCats` from `+2` to `+1` before shortening the `1.2s` ward.
