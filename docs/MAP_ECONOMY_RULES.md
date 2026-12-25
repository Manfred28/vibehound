# 3-Act Branching Sky Chart & Economy Rules (`MAP_ECONOMY_RULES`)

1. **Three Acts, Distinct Biomes & Boss Pools**:
   - **Act 1 (Twilight Frontier)**: 5 rows -> Boss from `{boss_zeppelin, boss_rook, boss_arachne}`.
   - **Act 2 (Molten & Ashen Skies)**: 6 rows -> Boss from `{boss_ignis, boss_purrdition, boss_vault_king}`.
   - **Act 3 (Abyssal & Solar Crown)**: 6 rows -> Boss from `{boss_nyx_void, boss_maw_leviathan, boss_solarius_light}`.
   - These are the full pools. A new player meets only `boss_zeppelin`, `boss_ignis` and `boss_nyx_void`; the other six are woken by chart pages (`docs/META_RULES.md`). A woken boss that has never been beaten is always the boss of its act; after that the act picks at random among its unlocked bosses.
2. **Graph Guarantees**:
   - Row 0 is always Skirmish; final row is always the Act Boss; penultimate row always includes a Field Hangar.
   - Every node has `>= 1` outgoing path (except Boss) and `>= 1` incoming path (except Row 0).
   - Never wire back-to-back Elite -> Elite or Bazaar -> Bazaar edges (including orphan donor edges).
3. **Six Node Types**: Skirmish (Module Draft + Scrip), Ace Elite (Relic + Module Draft + High Scrip), Sky Event (Wave Modifier + Field Tune-Up), Sky Bazaar (3 Modules, 1 Relic, Hull Repair), Field Hangar (Repair 40% Hull (28% from Ascension 4), Upgrade 1 Base Module to `+`, or Apply a Field Tune-Up), Act Boss (`+2` Slots + Airframe Retrofit + Hull Recovery).
4. **Brass Scrip Economy**: Earned from combat clears, in-combat coins, and skipping module drafts (`+25` Scrip, `+40` with Scavenger's Habit). Spent exclusively at Sky Bazaars.
5. **Drafts and relic offers use the run's own pool**: `RunState.modulePool` and `RunState.relicPool`, fixed when the run starts. A pilot's starting modules are always in their pool.
6. **A relic that needs something is only offered when the run has it** (`isRelicUsable`): lightning, frost and acid relics need that element, Shrapnel Fuse a trigger, Hairpin Capacitor an empty chamber, and Palindrome Feed a barrel that keeps at least 90% of its damage fired backwards.
