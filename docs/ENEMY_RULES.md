# Enemy Cadence, Bullet Budget & Boss Roster Rules (`ENEMY_RULES`)

1. **Squad Fire-Token Budget**: At most `2` regular enemies in Act 1 (`3` in Acts 2–3) may fire aimed spreads simultaneously. Signature geometric telegraphs (sniper lines, mines, prisms, dives, beams, boss setpieces) remain crisp and sharp.
2. **Flat ~3x HP Scaling Across Acts 1–3**:
   - Light: `75 / 145 / 230`
   - Medium: `110 / 210 / 330`
   - Heavy: `160 / 300 / 470`
   - Elite: `340 / 640 / 1020`
   - Miniboss: `680 / 1280 / 2000`
   - Boss: `2400 / 5200 / 9000`
3. **Flat Readable Enemy Damage**: Regular bullets deal `10–15`, Elite/Sniper/Heavy shots deal `13–18`, Boss heavy slams deal `22–32`. Ascension Ranks 2+ / 4+ add `+2` / `+4` flat damage to every enemy hit, applied once in `damagePlayer`.
4. **All 9 Winghound Bosses Preserved**: Baron von Whiskers, Rook Interceptor, Lady Arachne, Baron Ignis, Purrdition, Vault King, Nyx Void, Maw Leviathan, and Solarius Light all rotate across the 3 Acts.
5. **Engine-Owned Enemy Clocks**: `updateEnemies` (`src/game/engine/enemyUpdate.ts`) advances `stateTimer` (slowed by Chill on non-bosses, paused while frozen) and counts down `invulnTimer`, `phaseShiftTimer`, `recoilTimer`, `staggerTimer`, `spawnWardTimer` and `spawnAnimTimer`. Handlers set and read these but never tick them. It also steers `bossAimAxis` and runs the close-quarters pulse for every boss except Rook, who steers his own axis.
