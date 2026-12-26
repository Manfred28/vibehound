# 3-Act Branching Sky Chart & Economy Rules (`MAP_ECONOMY_RULES`)

1. **Three Acts, Distinct Biomes & Boss Pools**:
   - **Act 1 (Twilight Frontier)**: 5 rows -> Boss from `{boss_zeppelin, boss_rook, boss_arachne}`.
   - **Act 2 (Molten & Ashen Skies)**: 6 rows -> Boss from `{boss_ignis, boss_purrdition, boss_vault_king}`.
   - **Act 3 (Abyssal & Solar Crown)**: 6 rows -> Boss from `{boss_nyx_void, boss_maw_leviathan, boss_solarius_light}`.
   - The boss decides where its whole act is flown and what the chart is painted with (`getBossPlace` in `biomes.ts`): Baron twilight sky, Arachne Cinder Caverns, Ignis Molten Core, Purrdition Ashen Sanctum, Nyx Endless Dark, the Maw Final Maw, Solarius Eternal Light. The Rook and the Vault King have no painting yet and keep the sky of their act. Boss fights in flight logs follow the same table.
   - These are the full pools. A new player meets only `boss_zeppelin`, `boss_ignis` and `boss_nyx_void`; the other six are woken by chart pages (`docs/META_RULES.md`). A woken boss that has never been beaten is always the boss of its act; after that the act picks at random among its unlocked bosses.
2. **Graph Guarantees & Corridors**:
   - Row 0 is always 3 distinct Skirmishes (each carrying a distinct `skirmishIntel` specialization); final row is always the Act Boss; penultimate row places a Field Hangar on the Supply lane and an Elite or Bazaar on the Risk lane. Every Act has at least one Elite and one Bazaar; Act 1's guaranteed Elite is either in Row 2 or right before the Boss.
   - Every node has `>= 1` outgoing path (except Boss) and `>= 1` incoming path (except Row 0).
   - Never wire back-to-back Elite -> Elite or Bazaar -> Bazaar edges (including orphan donor edges).
   - Cross-lane bridges occur on deliberate junction rows (Rows 0 & 1 in Act 1; Rows 0, 1 & 3 in Acts 2–3) so committing to a Risk/Ace or Supply/Safe corridor shapes multi-stop routing. Every opening stop has at least one fork between it and the Boss.
3. **Six Node Types & Skirmish Intel**:
   - Skirmish (Module Draft + Scrip) rolls a `skirmishIntel` specialization: **Supply Convoy** (`+60%` Scrip), **Ordnance Patrol** (guarantees a Modifier/Multicast/Trigger in the draft), **Armored Escort** (Wave 3 Elite heavy + guarantees one `+` upgraded module in the draft), or **Elemental Wing** (guarantees an elemental module in the draft).
   - Ace Elite (Relic + Module Draft + High Scrip), Sky Event (rolled `WaveModifierId` revealed on the chart + Field Tune-Up; shooting down the **Gilded Baron** also drops `25` Scrip and opens a Sky Bazaar after the rewards), Sky Bazaar (3 Modules, 1 Relic, Hull Repair), Field Hangar (one job: Repair 40% Hull (28% from Ascension 4) is always there, plus 2 random stations out of Forge 1 Base Module to `+`, Trade In 1 module for 1 of 3 of the same kind keeping its `+`, and Fit or Move a Field Tune-Up; `src/game/runMap/hangar.ts`), Act Boss (`+2` Slots + Airframe Retrofit + Hull Recovery).
4. **Airspace Fronts**: Each Act rolls a connected 3–4 stop weather corridor (`Row 1 .. Row rows-2`): **Tailwind Corridor** (`0.8×` spawn delay, `+35%` Scrip), **Storm Front** (`+1` Elite light escort added to one wave of every fight, `1-of-4` draft crates), or **Quiet Thermals** (`1.12×` spawn delay, `+10%` Max Hull heal per clear, `-20%` Scrip).
5. **Brass Scrip Economy**: Earned from combat clears, in-combat coins, and skipping module drafts (`+25` Scrip, `+40` with Scavenger's Habit). Spent exclusively at Sky Bazaars.
6. **Drafts and relic offers use the run's own pool**: `RunState.modulePool` and `RunState.relicPool`, fixed when the run starts. A pilot's starting modules are always in their pool.
7. **A relic that needs something is only offered when the run has it** (`isRelicUsable`): lightning, frost and acid relics need that element, Shrapnel Fuse a trigger, Hairpin Capacitor an empty chamber, and Palindrome Feed a barrel that keeps at least 90% of its damage fired backwards.
