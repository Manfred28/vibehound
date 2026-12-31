# Relic Design Rules (`RELIC_RULES`)

1. **Fly, Dash, or Order Benders**: Every Relic must meaningfully alter Barrel-Roll behavior, barrel slot ordering, elemental payoff hooks, combat sustain, or Sky Chart economy — never invisible `+3%` spreadsheet filler.
2. **Seven Relic Buckets (46 Total Relics)**:
   - **Starter (5)**: Signature plane identity (`lucky_aviator_scarf`, `riveted_cowling`, `slipstream_coil`, `alchemical_condenser`, `twin_mainspring`).
   - **Barrel-Roll & Mobility**: `afterburn_trail`, `slipstream_spark`, `aerobatic_reserve`, `gyro_stabilizer`, `windshear_magnet`.
   - **Barrel Order & Trigger Benders**: `hairpin_capacitor`, `shrapnel_fuse`, `palindrome_feed`, `first_strike_primer`, `brass_metronome`, `deadeye_hover`, `split_manifold`, `spring_loaded_breech`, `lone_wolf`.
   - **Elemental & Crit**: `thermal_shock`, `conductive_coupling`, `cryo_prism`, `volatile_primer`, `static_siphon`, `acid_reservoir`.
   - **Sustain & Brotato Survivability**: `salvage_rivets`, `brass_bulkhead`, `gilded_plating`, `field_canteen`, `emergency_chute`, `rivet_patch_kit`.
   - **Map & Economy**: `barons_signet`, `scavengers_habit`, `ace_mechanic`, `warrant_hunter`, `golden_compass`, `marked_card`.
   - **Boss (9)**: see rule 4.
3. **No Duplicates**: Owned relics are excluded from Elite drops and Bazaar offers. With `marked_card`, an Elite offers two different relics and the player keeps one.
4. **Boss relics** (`src/game/relics/bossRelics.ts`, decisions `0023`, `0055`): each boss has one relic. Beating the boss for the first time adds it to the relic pool of every later run, also when that run is lost (`getRelicPool`). Bosses drop no relic themselves.
   - From then on aces and Bazaars offer it like any other relic. The run's end screen says so, and the Relic Cabinet names the boss until it is beaten.
   - An ace offers `noon_prism` only to a run with two of the four elements. Where there is something else to take, a pool that holds them is enough.
   - Their damage is measured in seconds of the barrel's estimated fire, so they keep up through the acts. It is secondary damage (`ORD-R12`).
   - Relics that act on a Barrel-Roll need a rest (or a risk, like flying close), because rolling is almost free.
   - `yarn_ball_cannon` (Baron), `ante_up` (Rook), `silk_spinneret` (Arachne), `crucible_heart` (Ignis, also a Fire enabler), `cracked_bell` (Purrdition), `vault_key` (Vault King), `phase_echo` (Nyx), `angler_lantern` (the Maw), `noon_prism` (Solarius).
