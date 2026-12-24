# Verification, Run-Sim & Determinism Rules (`VERIFICATION_RULES`)

1. **Unit & Invariant Tests (`npm test`)**: Vitest suite verifying Barrel-Roll physics, Flat Defense compilation, Draft Safety & Duplicate Fusion, Forward Chain Compiler & Retrofits, 3-Act Map Graph invariants, Relics & Meta Progression, Hazard Registry, Enemy behaviors, and Headless Engine determinism.
2. **3-Act Run Simulator (`npm run run-sim`)**: Simulates 40 runs per launch Starter Plane across Solar Crown Ascension 0 and 3, printing Win Rate, Act 1 Dead-Draft Rate at Node 3 (`<5%` target), Skirmish/Elite/Boss durations, Brass Scrip economy, and top picked modules.
3. **Real-Engine Trace (`npm run engine-trace`)**: Drives the real `WinghoundEngine` headlessly across Act 1–3 Skirmish, Elite, and Boss encounters to catch NaNs, crashes, or unintended simulation drift.
4. **Typecheck, Lint & Bundle**: `npm run lint` (`tsc --noEmit && oxlint src scripts`) and `npm run build` must both exit `0`.
