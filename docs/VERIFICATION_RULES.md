# Verification, Run-Sim & Determinism Rules (`VERIFICATION_RULES`)

1. **Unit & Invariant Tests (`npm test`)**: Vitest suite verifying Barrel-Roll physics, Flat Defense compilation, Draft Safety & Duplicate Fusion, Forward Chain Compiler & Retrofits, 3-Act Map Graph invariants, Relics & Meta Progression, Hazard Registry, Enemy behaviors, and Headless Engine determinism.
2. **3-Act Run Simulator (`npm run run-sim`)**: Two seeded parts; the same code prints the same report, whatever the core count.
   - **Draft invariants**: walks 200 draft-only runs across all 4 Starter Planes. Exits `1` on a dead-draft rate at Act 1 Node 3 of `5%` or more, orphaned status payoffs, or slot expansion errors.
   - **Combat runs**: flies full 3-act runs on the real `WinghoundEngine`, 10 per launch Starter Plane at Solar Crown Ascension 0 and 3 (`npm run run-sim -- --runs 50` for more). Prints win rate, Brass Scrip, fight times and hull lost by act and node type, the same per boss, and the most carried modules. Exits `1` only on NaN; balance numbers are reported, never gated.
   - **The pilot** (`scripts/lib/simPilot.ts`) dodges bullets, enemy bodies and hazard telegraphs with a 0.27 s reaction delay, tracking the 4 most urgent bullets. It is not calibrated against real players: use it to compare bosses, planes or two versions of the game, not to predict a player's win rate. A new `HAZARD_REGISTRY` entry needs a reader in `scripts/lib/pilotThreats.ts` (`simPilot.test.ts` enforces it).
   - **Stalls**: a fight where nothing takes damage for 45 s ends the run as a stall, counted apart from deaths and listed in a `WARN` line. A stall usually means an enemy that cannot be killed.
   - **Rewards** (`scripts/lib/combatRun.ts`) mirror `src/hooks/useRoguelikeRun.ts`; change both together.
3. **Real-Engine Trace (`npm run engine-trace`)**: Drives the real `WinghoundEngine` headlessly across Act 1–3 Skirmish, Elite, and Boss encounters to catch NaNs, crashes, or unintended simulation drift.
4. **Typecheck, Lint & Bundle**: `npm run lint` (`tsc --noEmit && oxlint src scripts`) and `npm run build` must both exit `0`.
