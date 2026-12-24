# 3-Act Branching Sky Chart & Economy Rules (`MAP_ECONOMY_RULES`)

1. **Three Acts, Distinct Biomes & Boss Pools**:
   - **Act 1 (Twilight Frontier)**: 5 rows -> Boss from `{boss_zeppelin, boss_rook, boss_arachne}`.
   - **Act 2 (Molten & Ashen Skies)**: 6 rows -> Boss from `{boss_ignis, boss_purrdition, boss_vault_king}`.
   - **Act 3 (Abyssal & Solar Crown)**: 6 rows -> Boss from `{boss_nyx_void, boss_maw_leviathan, boss_solarius_light}`.
2. **Graph Guarantees**:
   - Row 0 is always Skirmish; final row is always the Act Boss; penultimate row always includes a Field Hangar.
   - Every node has `>= 1` outgoing path (except Boss) and `>= 1` incoming path (except Row 0).
   - Never wire back-to-back Elite -> Elite or Bazaar -> Bazaar edges (including orphan donor edges).
3. **Six Node Types**: Skirmish (Module Draft + Scrip), Ace Elite (Relic + Module Draft + High Scrip), Sky Event (Wave Modifier + Field Tune-Up), Sky Bazaar (3 Modules, 1 Relic, Hull Repair), Field Hangar (Repair 40% Hull, Upgrade 1 Base Module to `+`, or Apply a Field Tune-Up), Act Boss (`+2` Slots + Airframe Retrofit + Hull Recovery).
4. **Brass Scrip Economy**: Earned from combat clears, in-combat coins, and skipping module drafts (`+25` Scrip, `+40` with Scavenger's Habit). Spent exclusively at Sky Bazaars.
