# Winghound — Feature Family Registry

The roguelike codebase is organized around 10 focused feature families, each governed by its own rules document under `/docs/`:

| # | Feature Family | Rules Document | Key Modules |
|---|---|---|---|
| 1 | Flight, Dodge & Flat Defense | `docs/FLIGHT_RULES.md` | `src/game/flight/barrelRoll.ts`, `src/game/flight/defense.ts`, `src/game/flight/inCombatDrops.ts`, `src/game/engine/playerUpdate.ts`, `src/game/engine/playerDamage.ts` |
| 2 | One Evolving Barrel & Ordnance | `docs/ORDNANCE_RULES.md` | `src/game/ordnance/moduleCatalog.ts`, `src/game/ordnance/draftPool.ts`, `src/game/chainCompiler.ts`, `src/game/chainReadout.ts`, `src/game/moduleRoles.ts` |
| 3 | Three-Tier Upgrades & Retrofits | `docs/UPGRADE_RULES.md` | `src/game/upgrades/fieldTuneUps.ts`, `src/game/upgrades/airframeRetrofits.ts` |
| 4 | Relics & Flight-Altering Triggers | `docs/RELIC_RULES.md` | `src/game/relics/relicCatalog.ts`, `src/game/relics/relicHooks.ts` |
| 5 | 3-Act Branching Sky Chart & Economy | `docs/MAP_ECONOMY_RULES.md` | `src/game/runMap/mapGenerator.ts`, `src/game/runMap/nodeEncounters.ts`, `src/game/runMap/bazaarStock.ts` |
| 6 | Enemies, Cadence & Boss Roster | `docs/ENEMY_RULES.md` | `src/game/enemies/scaling.ts`, `src/game/enemies/*`, `src/game/engine/waveSpawner.ts`, `src/game/engine/enemyUpdate.ts` |
| 7 | Visual Readability & Gouache Craft | `docs/VISUAL_RULES.md` | `src/game/renderer.ts`, `src/game/rendering/*`, `src/game/sprites.ts`, `src/game/unitAnimations.ts` |
| 8 | Starter Planes & Horizontal Meta | `docs/META_RULES.md` | `src/game/airframes/starterPlanes.ts`, `src/game/meta/metaProgression.ts`, `src/game/persistence/*` |
| 9 | Diegetic Game UI & Pinned Barrel UX *(8.0 / 10 · Target 7.0)* | `docs/UI_UX_RULES.md` | `src/components/TactileChrome.tsx`, `src/components/PinnedBarrelDock.tsx`, `src/components/HudOverlay.tsx`, `src/components/RunMapScreen.tsx`, `src/components/PlaneSelectScreen.tsx`, `src/components/NodeRewardModal.tsx`, `src/components/BossRewardModal.tsx`, `src/components/RunBazaarModal.tsx`, `src/components/FieldHangarModal.tsx`, `src/components/EndModal.tsx`, `src/components/SettingsModal.tsx` |
| 10 | Verification, Run-Sim & Determinism | `docs/VERIFICATION_RULES.md` | `scripts/runSim.ts`, `scripts/engineTrace.ts`, `scripts/lib/headlessEngine.ts`, `src/game/__tests__/*` |
