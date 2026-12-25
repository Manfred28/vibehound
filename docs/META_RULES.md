# Starter Planes & Buster's Chart Rules (`META_RULES`)

1. **Four Distinct Starter Planes** (starting modules are listed in chamber order; the modifier always sits before its projectile so both work from the first shot):
   - **Barnaby's Terrier (`terrier`)**: 100 Hull, 1 Dash (`0.90s`), starts with `twin_barrel` + `rivet_bolt` + `lucky_aviator_scarf` (+10 Hull heal per clear).
   - **Iron Broadhead (`broadhead`)**: 120 Hull, 1 Heavy Roll (`1.50s`, clears up to 3 bullets), starts with `heavy_brass` + `flak_canister` + `riveted_cowling` (+12 Start Shield).
   - **Tesla Swift (`swift`)**: 80 Hull, 2 Dashes (`0.75s`, `+14%` cruise speed), starts with `deadeye_lens` + `arc_spark` + `slipstream_coil` (graze during dash fires Slot 1 free).
   - **Alchemist's Moth (`moth`)**: 95 Hull, 1 Dash (`0.88s`), starts with `rapid_breech` + `vitriol_ampoule` + `alchemical_condenser` (spreads Burn/Acid on kill).
2. **Unlocks come from Buster's Chart** (`src/game/meta/chartPages.ts`, ADR-011):
   - Runs earn **Postmarks**, win or lose. Postmarks restore pages between runs at the Winghound Post. They are separate from Brass Scrip.
   - Only Barnaby is available at first. Sgt. Bruiser, Pippa and Dr. Mottle each join through a page.
   - A page may add modules, relics, a pilot, a boss or a small strength upgrade. A new module or relic must be in the starting pool or on exactly one page (tested).
   - Pages with `flight: true` are restored by clearing their flight log, never with Postmarks (`CHALLENGE_RULES`).
   - Everything unlocked is worked out from `restoredPages`. Do not store separate unlock flags.
3. **Permanent strength is small and capped by Ascension**:
   - Tier 1 (after the first Act 2 boss kill): `+5` Hull, and one draft reroll per run. Later tiers each need a win at the next Ascension rank.
   - Never damage. Every upgrade can be switched off.
4. **Newcomer help**: an unbeaten boss loses 15% Hull after 2 losses to it and 30% after 4 (Act 3: after 1 and 2). It ends with the first win against it.
5. **Balance is tuned with the full chart unlocked.** A fresh chart only needs to be winnable.
6. **Story**: scenes are plain data in `src/game/story/`. `getDueScene` picks at most one per landing, and beats wait for each other (`BEAT_WAITS_FOR`). Before S9 nobody says keeper, key or winding (tested).
7. **Save Migrations**: All `localStorage` keys live in `src/game/persistence/storageKeys.ts` with versioned forward migration. Version 2 deliberately resets version 1 saves.
