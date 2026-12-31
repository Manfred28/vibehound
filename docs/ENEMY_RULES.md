# Enemy Cadence, Bullet Budget & Boss Roster Rules (`ENEMY_RULES`)

1. **Squad Fire-Token Budget**: At most `2` regular enemies in Act 1 (`3` in Acts 2–3) may fire aimed spreads simultaneously. Signature geometric telegraphs (sniper lines, mines, prisms, dives, beams, boss setpieces) remain crisp and sharp.
2. **Flat ~4x HP Scaling Across Acts 1–3** (~5x for bosses):
   - Light: `75 / 160 / 290`
   - Medium: `110 / 235 / 420`
   - Heavy: `160 / 335 / 600`
   - Elite: `380 / 780 / 1450`
   - Miniboss: `1250 / 3600 / 7200`
   - Boss: `3500 / 9400 / 19000`
3. **Flat Readable Enemy Damage**: Regular bullets deal `10–15`, Elite/Sniper/Heavy shots deal `13–18`, Boss heavy slams deal `22–32`. Ascension Ranks 3+ / 5 add `+2` / `+4` flat damage to every enemy hit, applied once in `damagePlayer`.
4. **All 9 Winghound Bosses Preserved**: Baron von Whiskers, Rook Interceptor, Lady Arachne, Baron Ignis, Purrdition, Vault King, Nyx Void, Maw Leviathan, and Solarius Light all rotate across the 3 Acts.
   - **Boss packs**: Rook, Arachne, Purrdition, the Vault King, Nyx, the Maw and Solarius bring their own cats, which replace the act's usual pack in every fight of an act they lead (`BOSS_PACKS` in `src/game/runMap/nodeEncounters.ts`). The Baron and Ignis fly with the usual pack. Flight logs keep their own roster.
5. **Engine-Owned Enemy Clocks**: `updateEnemies` (`src/game/engine/enemyUpdate.ts`) advances `stateTimer` (slowed by Chill on non-bosses, paused while frozen) and counts down `invulnTimer`, `phaseShiftTimer`, `recoilTimer`, `staggerTimer`, `spawnWardTimer` and `spawnAnimTimer`. Handlers set and read these but never tick them. It also steers `bossAimAxis` and runs the close-quarters pulse for every boss except Rook, who steers his own axis.
6. **Rook's Card Table**: Rook must spend part of every phase parked inside the arena and open to fire (`table` mode, 6.5–7.5s). Card rings always leave one `0.95 rad` gap; the first faces the player and each next gap shifts `0.6 rad`.
7. **New Tricks** (Ascension 6, `src/game/tricks/`): each regular cat has one second attack.
   - It must need a **different dodge** from the cat's first attack, not more bullets. It may not depend on which cat the player shoots, since auto-aim picks the nearest.
   - Only one is in the air at a time, then a rest of `TRICK_REST_SEC`. The same cat never does two in a row. Never in boss fights or flight logs.
   - Every one has its own wind-up in the cat's normal colours, with no tint. Aces warn 15% shorter and add nothing else. It ends when its cat dies.
   - Damage goes through `hurt`, under the source `<kind>.trick`, so reports can tell which one hurts most. Each needs a reader in `scripts/lib/trickThreats.ts`, or the test pilot cannot see it.
8. **Every new regular cat is judged as a stray for every act** (decision `0062`). From Ascension 1 a stray, a guest cat from another region, joins each squad.
   - **Measure**: put the cat in its boss's pack (`BOSS_PACKS`), then run `npm run stray-lab -- --kinds new_cat`. It flies 200 Ascension 1 skirmishes per act with the cat as the stray, and the same flights without one, with the themed lab builds (Act 3 uses the Act 2 builds). The result is the extra hull lost per skirmish.
   - **Close calls**: when a result is within two of its `±` of `2.5`, fly it again with `--flights 600` and use that result.
   - **Decide per act**: below `2.5` (`MAX_STRAY_HULL_COST`) the cat goes in `STRAYS`, otherwise in `TOO_HARD_STRAYS` (`src/game/ascension.ts`). `ascensionRanks.test.ts` fails until it is in one of them for every act where it is not a usual cat.
   - **Check**: compare `npm run run-sim -- --asc 2 --runs 75` before and after, and write the measured numbers in the decision record.
   - Measure a cat again when its attacks change.
   - Never add a way around the boss gate: a cat strays in only after the player has beaten a boss it flies with.
- **Squad Pacing & Arrival Ward (Phase 3)**: In Acts 2–3 (excluding bosses, duels, and flight logs), while 3 or fewer cats are alive or announced, `updateWaveSpawner` calls the next queued cat after `0.15s` while keeping the `0.9s` edge warning. From Altitude 3+, regular cats and elites arrive with an arrival ward (`0.8s / 1.0s / 1.2s` taking 75% less damage); the fire budget of 3 attackers stays unchanged.
