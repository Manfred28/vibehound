# 0062 — More strays, from beaten bosses, never twice in a row

## Metadata
- **Date**: `2026-12-29`
- **Game/Balance Version**: `1.18.53`
- **Status**: `Accepted`; replaces the pools of `0059`
- **Affected Files**: `src/game/ascension.ts`, `src/game/runMap/nodeEncounters.ts`, `src/game/runMap/mapGenerator.ts`, `src/game/meta/chartPages.ts`, `src/hooks/useRoguelikeRun.ts`, `scripts/strayLab.ts`, `scripts/lib/strayWorker.ts`

## Context & Observed Data
- With `0059` every fight rolled alone from 3 to 5 cats. The same stray came twice in a row in 40% of Act 1 steps, 28% in Act 2 and 22% in Act 3, so strays looked fixed per act.
- Every regular cat was flown as a stray in each act: 200 skirmishes each at Ascension 1, themed lab builds, and the hull lost beyond the same fights without a stray. Error is about ±0.6 in Acts 1 and 2 and ±1.1 in Act 3. Act 3 used the Act 2 builds, since its own clear too fast to tell cats apart, so its row does not compare with the others.

| Act | Extra hull lost per skirmish |
|---|---|
| 1 | Warlock 1.4, Tortie 1.5, Weaver 1.6, Skitter 1.6, Ragdoll 1.7, Ocular 1.9, Sphynx 2.3, Lynx 2.6, Imp 2.6, Mawcat 3.1, Birman 3.4, Caracal 3.5, Maine Coon 3.5, Gargoyle 4.3, Bastion 4.7, Fang 5.0 |
| 2 | Skitter 1.0, Weaver 1.2, Siamese 1.3, Maine Coon 1.9, Gargoyle 1.9, Sphynx 2.1, Warlock 2.2, Tabby 2.2, Ragdoll 2.8, Imp 2.8, Mawcat 3.2, Birman 3.2, Ocular 3.7, Calico 4.4, Bastion 4.7, Fang 5.4 |
| 3 | Tortie 1.5, Siamese 1.5, Warlock 2.5, Weaver 2.8, Ragdoll 3.3, Skitter 4.6, Ocular 5.3, Imp 5.7, Maine Coon 6.4, Gargoyle 7.5, Caracal 8.4, Calico 8.6, Lynx 8.9, Tabby 9.1, Mawcat 9.3, Fang 12.9 |

- The Vault King's cats (`0060-vault-king-pack`), 600 skirmishes each (error ±0.3 to 0.4 in Acts 1 and 2, ±0.6 to 0.7 in Act 3). At 200 flights several were too close to 2.5 to call.

| Act | Munchkin | Persian | Korat |
|---|---|---|---|
| 1 | **1.3** | 2.8 | 3.1 |
| 2 | **1.0** | **1.6** | 2.8 |
| 3 | 4.5 | 3.7 | 8.4 |

## Decision
- **Every cat below 2.5 joins its act's pool** (Act 3's Warlock measured 2.49). The cats of `0059` stay, also those above 2.5. The Munchkin joins Acts 1 and 2 and the Persian Act 2; the Korat joins none.
- **Every new regular cat is judged the same way** (`ENEMY_RULES` 8, `npm run stray-lab`). A test fails until it is in `STRAYS` or `TOO_HARD_STRAYS` for every act.
- **Only cats of beaten bosses**: a cat may stray in once the player has beaten a boss whose act it flies in (`getKnownCats`). The map is rolled when the run starts, so a first win counts from the next run.
- **No route meets the same stray twice in a row**, also past a hangar or a Rival Ace Duel, which have none. The roll backs up when a stop has no cat left.
- Both rules are strict: when no cat fits, the fight has no stray. With the three starting bosses beaten that never happens. Maps saved before `0059` have no strays either.

## Rejected Alternatives
- **Dropping the `0059` cats above 2.5**: not asked for. Calico Bomber and Hell Gargoyle in Act 3 are the first to go if strays there feel unfair.

## Verification & Revisit Triggers
- `npm run run-sim -- --asc 2 --runs 75` (300 runs each, every boss beaten): 42% won before, 39% after. Within noise (about ±4 points each), though an earlier version without the Vault King's cats also read 3 points lower.
- **Revisit** close calls (the Persian in Act 1, the Korat in Act 2) when their attacks change.
