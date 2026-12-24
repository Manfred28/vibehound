# Winghound — Playtest & Verification Playlist

Run this checklist after every gameplay or balance change:

1. **Unit & Invariant Suite**: `npm test` (20 test files covering Barrel-Roll, Flat Defense, Draft Safety, Forward Chain Compiler, 3-Act Map Graph, Relics, Upgrades, Bosses, and Headless Engine Determinism).
2. **3-Act Run Simulator**: `npm run run-sim` — verify:
   - Act 1 Dead-Draft rate at Node 3 `< 5%`.
   - Win-rate curve scales cleanly from Solar Crown Ascension 0 to Ascension 3.
   - 25+ unique modules picked across runs with no single staple dominating.
3. **Real-Engine Determinism Trace**: `npm run engine-trace` — verify zero NaN coordinates, zero crashes, active firing, and deterministic results across Act 1–3 Skirmish/Elite/Boss cases.
4. **Typecheck, Lint & Bundle**: `npm run lint && npm run build`.
5. **Interactive Feel Spot-Check**:
   - Select Barnaby's Terrier, Iron Broadhead, and Tesla Swift -> verify distinct Hull, Dash charges, and starting barrels.
   - Drag/swap modules in the Pinned Barrel Dock between Skirmish drafts, Bazaar, and Field Hangar.
   - Barrel-Roll through Baron von Whiskers and Baron Ignis radial telegraphs -> verify clean i-frame weave.
