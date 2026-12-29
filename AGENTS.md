# Winghound Agent Instructions

## Default Delivery Workflow (Auto-PR)
- **Skip the review/approval pause before creating a PR.** When a coding task is complete and verified, proceed directly to committing, pushing, and opening or updating the pull request without waiting for user confirmation.
- **Branching**: Always work on a descriptive feature/fix/refactor branch (e.g., `refactor/...`, `feat/...`, `fix/...`, `balance/...`). Never push directly to `main`.
- **Create or update the PR**:
  - If the current branch does not yet have an open PR, push the branch and create a PR against `main` via `gh pr create --base main --head <branch> --title "..." --body "..."`.
  - If the current branch already has an open PR, push the new commits and update the PR title/body if scope changed via `gh pr edit`.
  - Always report the resulting PR URL in the final response.

## Required Verification Before Pushing
Run these checks before opening or updating a PR:
1. `npm run lint` (`tsc --noEmit && oxlint src scripts`)
2. `npm test` (Vitest unit tests)
3. `npm run build` (production Vite bundle)
4. When touching combat, ordnance, enemies, waves, drafts, or balance, also run:
   - `npm run run-sim` (200-run draft/map invariant audit + real headless `WinghoundEngine` combat benchmark across Act 1–3 skirmishes and bosses)
   - `npm run engine-trace` for refactors of engine code that must not change gameplay: run it with `--out base.json` before the change and `--compare base.json` after. Any difference is a behaviour change.

## Architecture Guardrails
- **Engine Layout**: `src/game/engine.ts` is a thin shell (canvas, frame loop, tick order, public API). Put game logic in `src/game/engine/*` as functions taking the shared `EngineRuntime` (`src/game/engine/runtime.ts`). `src/game/engineState.ts` and `src/game/ordnanceCombat.ts` only re-export `src/game/world/*` and `src/game/ordnance/*`; add code to those folders, not to the entry points.
- **Arena Hazards**: Register new hazards in `HAZARD_REGISTRY` (`src/game/engine/hazardRegistry.ts`) so simulation ticks, depth-ordered rendering, and stage/wave resets stay in sync automatically.
- **New Regular Cats**: Judge every new or changed regular enemy as a guest (stray) for each act with `npm run stray-lab`, and add it to `STRAYS` or `TOO_HARD_STRAYS` (`src/game/ascension.ts`). Method: `docs/ENEMY_RULES.md`, rule 8.
- **Projectiles & Bullet Pool**: Keep pooled `PlayerBullet` defaults centralized in `createDefaultPlayerBullet` / `resetPlayerBulletExperimentalFields` (`src/game/world/playerBulletDefaults.ts`), and register fuse-end detonation behaviors in `BULLET_FUSE_HANDLERS` (`src/game/ordnance/bulletFuses.ts`).
- **Ordnance Role Inventory & Niche Rules (`ORD-R1..R12`)**: Every module blueprint requires an entry in `MODULE_ROLES` (`src/game/moduleRoles.ts`); changing an existing row needs a decision record. Player code may slow enemy bullets (zone, once, ≥ 0.60×) but never remove or redirect them (Chaff is the only exception, `ORD-R2`). Secondary damage (`ORD-R12`) never crits, applies Charge, or recurses.
- **Draft Pools & Slot Placement**: Module drafting, elemental payoffs, duplicate fusion, and smart modifier placement live in `src/game/ordnance/draftPool.ts` (`getEligibleDraftArchetypeIds`, `rollModuleDraftChoices`, `addOrFuseModuleInBarrel`). Starter plane barrels in `src/game/airframes/starterPlanes.ts` must always place modifiers/multicasts before projectiles so every starting slot is active.
- **Persistence & Save Migrations**: Centralize `localStorage` keys in `src/game/persistence/storageKeys.ts`. Whenever changing `MetaSaveState` or `RunState`, keep forward migration logic in `src/game/persistence/saveMigration.ts` (`migrateMetaSave`) rather than discarding older saves.
- **Plain Words**: Player-facing text avoids aircraft and trade terms most people don't know (banking, cowling, aileron); "take off", "sortie" and "cast off" are fine. See rule 10 in `docs/UI_UX_RULES.md`; `plainWords.test.ts` checks it.
- **UI Settings**: Read and mutate player settings via `useSettings()` (`src/contexts/SettingsContext.tsx`) instead of prop-drilling through intermediate views.
- **Production Assets**: Never commit telemetry dumps, playtest logs, or screenshots into `public/` (Vite copies `public/` verbatim into `dist/`).
