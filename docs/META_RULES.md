# Starter Planes & Horizontal Meta Rules (`META_RULES`)

1. **Four Distinct Starter Planes**:
   - **Barnaby's Terrier (`terrier`)**: 100 Hull, 1 Dash (`0.90s`), starts with `rivet_bolt` + `twin_barrel` + `lucky_aviator_scarf` (+10 Hull heal per clear).
   - **Iron Broadhead (`broadhead`)**: 120 Hull, 1 Heavy Roll (`1.05s`, clears up to 3 bullets), starts with `flak_canister` + `heavy_brass` + `riveted_cowling` (+20 Start Shield).
   - **Tesla Swift (`swift`)**: 80 Hull, 2 Dashes (`0.75s`, `+14%` cruise speed), starts with `arc_spark` + `deadeye_lens` + `slipstream_coil` (graze during dash fires Slot 1 free).
   - **Alchemist's Moth (`moth`, unlocked on first win)**: 95 Hull, 1 Dash (`0.88s`), starts with `vitriol_ampoule` + `rapid_breech` + `alchemical_condenser` (spreads Burn/Acid on kill).
2. **Strictly Horizontal Meta Progression**:
   - No vertical `+5% HP / +5% Damage` grind trees.
   - Defeating 2 cumulative bosses unlocks **Pack 1** modules (Cryo & Acid specialists).
   - First full 3-Act win unlocks **Alchemist's Moth** and **Solar Crown Ascension Rank 1** (up to Rank 5).
3. **Save Migrations**: All `localStorage` keys live in `src/game/persistence/storageKeys.ts` with versioned forward migration.
