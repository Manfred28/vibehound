# Flight, Barrel-Roll & Flat Defense Rules (`FLIGHT_RULES`)

1. **Flat Readable Hull**: Base Hull is determined solely by Starter Plane (`terrier`: 100, `broadhead`: 120, `swift`: 80, `moth`: 95, `dachshund`: 110). Regular hits deal 10–18 damage; heavy boss slams deal 22–32 damage.
2. **Post-Hit Invulnerability**: `0.55s` i-frames after taking hull damage so overlapping bullets never frame-1 delete the player.
3. **Barrel-Roll / Boost Dash**:
   - Base duration: `0.22s` of full bullet i-frames and speed burst (`680 px/s`).
   - Base cooldown: `0.90s` (`broadhead`: `1.50s` Heavy Roll; `swift`: `0.75s` with 2 charges).
   - **ORD-R2 Exception**: Iron Broadhead's Heavy Roll may clear up to 3 enemy bullets on roll start; no other player flight ability deletes enemy bullets.
4. **Brotato-Style Flat Survival**: Relics and Airframe Tweaks adjust simple flat values (`+Max Hull`, `+Start-of-Fight Shield`, `+Dash Charges`, `+Flat DR`, `-Dash Cooldown`). No Armor/Evasion/ES recharge formulas.
5. **In-Combat Drops**: Enemies drop physical pickups only (`scrip_coin`, `repair_rivet`, `overcharge_cell`). Modules never drop on combat floors.
