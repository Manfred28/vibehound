# Three-Tier Upgrade Hierarchy Rules (`UPGRADE_RULES`)

1. **Tier 1 — Modules (Common Run Building Blocks)**:
   - Drafted 1-of-3 after Skirmishes, Sky Events and Ace Elites (with a Skip-for-Brass-Scrip button) or purchased at the Sky Bazaar.
   - Upgraded to `+` via Duplicate Fusion or a Field Hangar's forge.
2. **Tier 2 — Field Tune-Ups (Sky Events & Field Hangars)**:
   - **Slot Enchantments** (bound to a specific barrel slot): Overbored Rifling (`+25%` dmg), Frictionless Relay (removes trigger power drag), Hair-Trigger Pin (`+18%` fire rate), Phosphor Sleeve (adds Ignite), Twin-Pin Clamp (`+1` proj), Stabilizer Fins (tighter spread + velocity).
   - **Airframe Tweaks**: Reinforced Bulkhead (`+15` Max Hull), Trimmed Ailerons (`-0.15s` Dash Cooldown), Tightened Choke (`-10%` spread, once per run), Extra Wing Clamp (`+1` Wing Reserve slot).
   - A Sky Event always offers 3. A Field Hangar can offer 3 only while no chamber has a slot enchantment; after that it can move a fitted one to another chamber instead (two trade places).
3. **Tier 3 — Airframe Retrofits (Boss-Only Structural Upgrades)**:
   - Offered 1-of-3 from a pool of 10 after defeating Act 1 and Act 2 Bosses alongside `+2` Barrel Slots. Each card previews the player's current barrel with that retrofit and warns about modules it would disconnect:
     - `looping_feed`: Trailing modifiers wrap onto Slot 1.
     - `twin_breech_split`: Slots 1–3 and 4–6 fire simultaneously as twin branches.
     - `welded_free_relay`: Slot 2 automatically fires Slot 3 on hit without spending a Trigger slot (partial charge applies, see `ORDNANCE_RULES.md`).
     - `overclocked_barrel`: `+25%` global fire rate, `-15` Max Hull.
     - `capacitor_breech`: Every 3rd volley gains `+35%` crit chance.
     - `echo_breech`: Every 3rd volley echoes Slot 1 at `65%` power.
     - `master_chamber`: A Modifier (not a Multicast) in Slot 1 applies to every Projectile in its barrel.
     - `wing_guns`: Every 3rd volley also fires each Projectile in the Wing Reserve, without the barrel's modifiers.
     - `tail_gun`: Every volley also fires backwards at `50%` power, without Triggers.
     - `long_breech`: `+40%` damage, `-20%` fire rate.
