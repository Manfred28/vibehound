# Winghound — Feature Family Registry & Scorecard

The roguelike codebase is organized around 10 focused feature families, each governed by its own rules document under `/docs/` and audited against `VISION.md` (Target: `7.0 / 10` per family).

**Overall 10-Family Score: `8.3 / 10`** (All 10 families exceed the `7.0 / 10` target.)

| # | Feature Family | Score | Rules Document | Key Audit Findings & Modules |
|---|---|---|---|---|
| 1 | Flight, Dodge & Flat Defense | **8.5 / 10** | `docs/FLIGHT_RULES.md` | Flat Hull + Start Shield, 0.22s i-frame Barrel-Roll + Heavy Roll clear, 0.55s post-hit grace, zero ARPG defense bloat (`src/game/flight/*`, `src/game/engine/playerUpdate.ts`, `playerDamage.ts`). |
| 2 | One Evolving Barrel & Ordnance | **8.4 / 10** | `docs/ORDNANCE_RULES.md` | 4->6->8 slot progression, 2-slot Wing Reserve, Duplicate Fusion, Room 1 safety & status-payoff gating (`run-sim` 200 runs: `3.5%` Act 1 dead-draft @ N3, `0` orphaned payoffs, `39` unique modules drafted). |
| 3 | Three-Tier Upgrades & Retrofits | **8.2 / 10** | `docs/UPGRADE_RULES.md` | 10/10 Boss Airframe Retrofits and 10/10 Field Tune-Ups verified 100% wired into `chainCompiler.ts`, `defense.ts`, `playerUpdate.ts`, and `useRoguelikeRun.ts`. |
| 4 | Relics & Flight-Altering Triggers | **8.5 / 10** | `docs/RELIC_RULES.md` | 46/46 Relics verified 100% wired at runtime (`cryo_prism` +4 shatter shards, `acid_reservoir` +15% corroded dmg, `field_canteen` +15% Hangar repair all wired & regression-tested). |
| 5 | 3-Act Branching Sky Chart & Economy | **8.0 / 10** | `docs/MAP_ECONOMY_RULES.md` | Deterministic seeded 3-Act branching DAG, Skirmish/Elite/Sky Event/Bazaar/Hangar/Boss cadence, Brass Scrip economy with Bazaar discounts & skip bonuses. |
| 6 | Enemies, Cadence & Boss Roster | **8.2 / 10** | `docs/ENEMY_RULES.md` | 9/9 Act Bosses verified reachable in `run-sim`; Squad Fire-Token Budget (`enemyUpdate.ts`) keeps ambient bullet soup suppressed while keeping signature geometric telegraphs sharp. |
| 7 | Visual Readability & Gouache Craft | **8.5 / 10** | `docs/VISUAL_RULES.md` | Bespoke 1930s hand-painted gouache biplane sprites + pilot-matched silk scarves for all 5 starter airframes; 43/43 combat units 100% animated with 3-frame sheets or articulated motion. |
| 8 | Starter Planes & Horizontal Meta | **8.3 / 10** | `docs/META_RULES.md` | 5 distinct planes (Terrier, Iron Broadhead, Tesla Swift, Alchemist's Moth, Clockwork Dachshund) with unique portraits, starting barrels & relics, plus strictly horizontal unlocks (Pack 1, Moth, Solar Crown Ascension 0–5). |
| 9 | Diegetic Game UI & Pinned Barrel UX | **8.4 / 10** | `docs/UI_UX_RULES.md` | Tactile 1930s brass/leather/parchment chrome across all 10 screens, full mobile layout ergonomics, active pilot medallions everywhere, and live animated rotary brass barrel HUD indicator. |
| 10 | Verification, Run-Sim & Determinism | **8.1 / 10** | `docs/VERIFICATION_RULES.md` | 200-run Monte Carlo `run-sim`, 4-scenario deterministic `engine-trace` (0 NaN, replay-identical), and 74 Vitest unit tests covering combat, drafts, relics, maps, and sprite coverage. |
