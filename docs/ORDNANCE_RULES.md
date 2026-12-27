# Evolving Barrel & Ordnance Rules (`ORDNANCE_RULES`)

1. **Strictly One Evolving Barrel**: Every run starts with 4 open slots. Beating Act 1 Boss grants `+2` slots (6 total); beating Act 2 Boss grants `+2` slots (8 total).
2. **Two Module States Only**: Base and `+` (Upgraded). No item levels (iLvl) or 4-tier rarity stat multipliers. Duplicate Fusion automatically upgrades an owned Base module to `+` when drafted or bought.
3. **2-Slot Wing Reserve**: Replaces ARPG cargo stash. Holds up to 2 spare modules (3 with `extra_wing_clamp`) so players can bank combo pieces until they unlock slots or partners.
4. **Forward Chain Compiler**: Deterministic left-to-right compilation. Modifiers/Multicasts attach to the next Projectile; Triggers link the preceding carrier Projectile to the following payload Projectile (max depth `3`). A drafted or bought Modifier, Multicast or Trigger that would be dead in the first open chamber is seated before the nearest Projectile that makes it live; enchanted chambers are never shifted.
   - **Damage mods add up** (decision `0022`): damage bonuses of modifiers on the same weapon are summed, multicast penalties and the Long Breech retrofit multiply.
   - **Partial charge** (decisions `0022`, `0026`, `0030`): On-Hit links (Welded Free Relay included), On-Expire, In-Flight and Orbit links fire every time, at the power recharged since the last shot: full after half the payload's own reload, never below `10%`. Weak payloads are drawn smaller and dimmer. Other triggers always fire at full power. Code: `ordnance/relayCharge.ts`.
   - **Flight modules** (decision `0030`): Orbit Gimbal is a Modifier. With a gun before it, it links the two and the next gun's shots circle the first gun's. With none, or right after a trigger or a gun without a flying shot (Prism Beam, Dive-Siren), they circle the plane. Boomerang Vane turns shots back at the plane, and a dodged one goes out again. A flight module that does nothing for a gun is idle and says so (`ordnance/gunFit.ts`).
   - **Lingering shots** (decision `0035`): Clockwork Mines (5 s) and Ball Lightning have no limit in flight. Ball Lightning is always one orb per cast: extra shots add damage and zap targets, and its card says so. An orb with an On-Expire link ends at the arena edge. At most 6 Gravity Vortices are active, and overlapping ones add up in full, on bosses too.
   - **Fire and frost zones** (decision `0036`): overlapping fires add up in full, at most 24 burn. Cryo-Spire is one spire per cast, with no limit on how many stand. Each extra shot widens it by 12% (at most +50%) and adds half a shot of damage: its strength is area, not damage (decision `0037`). Incendiary Flare+ leaves a 2.5 s patch where it hits, and its links fire on the hit, not from the patch.
5. **60fps Overcharge Compression**: Preserved as the frame-budget safety guardrail when huge trigger chains exceed active projectile budgets — folds excess spawns into boosted Overcharged shots rather than imposing harsh ARPG DPS ceilings.
6. **Draft Safety & Elemental Payoffs**:
   - Room 1 draft guarantees at least 1 Projectile and 1 Modifier/Multicast.
   - A crate always holds 3 modules. In a Storm Front one of them arrives as a `+`.
   - `fire_payoff`, `frost_payoff`, and `acid_payoff` modules may be offered before the element is owned, as long as the run's module pool holds an enabler for it. The card says which element is missing (`getMissingElement`).
   - `trigger` modules may be offered from the first crate, even with a single gun (decision `0025`).
   - **Trigger lesson** (decision `0025`): until a player has flown a linked trigger, any crate opened with 2 or more Projectiles and no trigger owned holds an On-Hit Relay. Simulations leave this off.
   - **Taking turns**: the barrel rack draws one pipe per chain, broken between guns that take turns, and says how to link them (`getBarrelChains`, `ChainReadoutSummary.hint`).
7. **Elemental Identities** (decision `0019`; keep these distinct when tuning):
   - **Fire** burns steadily and hits burning targets harder.
   - **Acid** is patient: Corrosion keeps melting while the player dodges, eats Armor and spreads on death. Early Boil and faster ticks belong to Alkahest Catalyst alone.
   - **Lightning** is spiky crowd control: chains and crit Discharges. With no second enemy in range both arc back into the target, at a lower rate than Fire or Kinetic on bosses.
   - **Cryo** controls: Chill slows regular enemies and makes any target Brittle (`+8%` damage taken per stack, `+64%` while Frozen or Frostbound). It should deal the least damage of the four, but no more than about 25% less.
   - **Kinetic** has no status: raw, reliable damage.
8. **Ordnance Role Invariants (`ORD-R1..R12`)**: Every module blueprint has an entry in `MODULE_ROLES`. Secondary damage (`ORD-R12`) never crits, applies Charge, or recurses. A weapon's own blast is not secondary: everything in it takes a direct hit, while links and chain lightning fire once per blast (`ordnance/blastHit.ts`, decision `0032`).
- **Terminology (Phase 2)**: Use **reload** for how often a gun fires and **recharge** for how long a linked payload needs to return to full power (half its reload). `computeLinkPowerStats` in `chainCompiler.ts` is the single source of truth shared by `estimateNodeCycleDamage` and `getLinkPower`.
