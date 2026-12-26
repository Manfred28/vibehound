# Enemy Cadence, Bullet Budget & Boss Roster Rules (`ENEMY_RULES`)

1. **Squad Fire-Token Budget**: At most `2` regular enemies in Act 1 (`3` in Acts 2–3) may fire aimed spreads simultaneously. Signature geometric telegraphs (sniper lines, mines, prisms, dives, beams, boss setpieces) remain crisp and sharp.
2. **Flat ~4x HP Scaling Across Acts 1–3** (~5x for bosses):
   - Light: `75 / 160 / 290`
   - Medium: `110 / 235 / 420`
   - Heavy: `160 / 335 / 600`
   - Elite: `380 / 780 / 1450`
   - Miniboss: `760 / 1550 / 2850`
   - Boss: `3500 / 9400 / 19000`
3. **Flat Readable Enemy Damage**: Regular bullets deal `10–15`, Elite/Sniper/Heavy shots deal `13–18`, Boss heavy slams deal `22–32`. Ascension Ranks 3+ / 5 add `+2` / `+4` flat damage to every enemy hit, applied once in `damagePlayer`.
4. **All 9 Winghound Bosses Preserved**: Baron von Whiskers, Rook Interceptor, Lady Arachne, Baron Ignis, Purrdition, Vault King, Nyx Void, Maw Leviathan, and Solarius Light all rotate across the 3 Acts.
   - **Boss packs**: Arachne, Purrdition, the Maw and Solarius bring their own cats, which replace the act's usual pack in every fight of an act they lead (`BOSS_PACKS` in `src/game/runMap/nodeEncounters.ts`). The other five fly with the usual pack. Flight logs keep their own roster.
5. **Engine-Owned Enemy Clocks**: `updateEnemies` (`src/game/engine/enemyUpdate.ts`) advances `stateTimer` (slowed by Chill on non-bosses, paused while frozen) and counts down `invulnTimer`, `phaseShiftTimer`, `recoilTimer`, `staggerTimer`, `spawnWardTimer` and `spawnAnimTimer`. Handlers set and read these but never tick them. It also steers `bossAimAxis` and runs the close-quarters pulse for every boss except Rook, who steers his own axis.
6. **Rook's Card Table**: Rook must spend part of every phase parked inside the arena and open to fire (`table` mode, 6.5–7.5s). Card rings always leave one `0.95 rad` gap; the first faces the player and each next gap shifts `0.6 rad`.
