# 0059 — Each fight rolls its own stray

## Metadata
- **Date**: `2026-12-29`
- **Game/Balance Version**: `1.18.50`
- **Status**: `Accepted`; pools replaced by `0062`
- **Affected Files**: `src/game/ascension.ts`, `src/game/runMap/nodeEncounters.ts`, `src/game/runMap/mapGenerator.ts`, `src/game/types.ts`

## Context & Observed Data
- From Altitude 1 a stray joins every squad, but each act always sent the same one: Spider Skitter, Siamese Sniper, Hell Gargoyle. Every run met the same three. The owner expected them to be random.

## Decision
- Every fight rolls one stray from its act's pool (`STRAYS`) and keeps it for all its waves. Counts are unchanged: one in wave 1, two in later waves.
  - **Act 1 (light)**: Spider Skitter, Magma Lynx, Hell Imp.
  - **Act 2 (sniper)**: Siamese Sniper, Hell Warlock, Eldritch Ocular, Light Oracle Birman.
  - **Act 3 (heavy)**: Hell Gargoyle, Calico Bomber, Spider Weaver, Magma Tortie, Void Maine Coon.
- A cat that already flies in the fight is never its stray.
- The roll is stored on the map stop (`strayKind`), with its own dice: retries and every rank meet the same cat, and the rest of the map does not change. Maps saved before this get the first eligible cat of the pool.

## Reasoning & Trade-offs
- One role per pool keeps the hull a stray adds the same whatever is rolled.

## Rejected Alternatives
- **Spider Fang in Act 2**: cost 7.2 hull per skirmish against the Siamese Sniper's 3.1 (table below).
- **A roll per wave, or per act**: the owner chose per fight.

## Verification & Revisit Triggers
- Mean hull lost per skirmish, themed lab builds, 200 flights each (standard error 0.1 to 0.8):

| Act | No stray | Each stray |
|---|---|---|
| 1 | 1.8 | Skitter 3.4, Lynx 4.4, Imp 4.4 |
| 2 | 1.7 | Siamese 3.1, Warlock 3.8, Birman 5.0, Ocular 5.4, Fang 7.2 (left out) |
| 3 | 0.2 | Weaver 0.1, Tortie 0.3, Coon 0.7, Calico 0.8, Gargoyle 0.9 |

- The Act 3 builds clear too fast for that row to separate the cats.
- `npm run run-sim -- --asc 1 --runs 75` (300 runs each): 52% won before, 54% after, which is within noise. Higher ranks were not measured.
- **Revisit** if Act 2 skirmishes with an Ocular or a Birman stand out in player losses.
