# Winghound Roguelike Remix — Architecture Decision Records

## ADR-001: Replace PoE ARPG Defense Stack with Hades/Brotato Flat Hull + Barrel-Roll
- **Context**: Armor formulas, Evasion entropy, Accuracy, slow ES recharge, and the 3x3 Power Cube grid turned dogfighting into a spreadsheet soak check.
- **Decision**: Every Starter Plane has flat readable Hull (80–120 HP), 0.55s post-hit invulnerability, and an active Barrel-Roll dash (~0.22s i-frames, ~0.9s base cooldown). Survivability upgrades are simple flat Brotato numbers (+Hull, +Start Shield, +Dash Charge, Flat DR).

## ADR-002: Strictly One Evolving Barrel (4 -> 6 -> 8 Slots) with Base / + States Only
- **Context**: Multi-weapon chassis RNG, item levels, 4-tier rarity multipliers, and cargo management created inventory homework between stages.
- **Decision**: One evolving barrel per run with deterministic left-to-right forward compilation. Modules exist only as Base or `+` (Upgraded via Duplicate Fusion or Field Hangar). A 2-slot Wing Reserve replaces cargo stash.

## ADR-003: Draft Safety & Tag-Gated Status Payoffs
- **Status**: The opening draft rule stands. Locking payoffs until an enabler is owned is replaced by `docs/decisions/0023`, holding back triggers by `docs/decisions/0025`.
- **Context**: Unwirable triggers or orphan status payoffs can brick Act 1 builds.
- **Decision**: Room 1 drafts guarantee at least 1 Projectile and 1 Modifier/Multicast. Fire, Frost, and Acid payoff modules stay locked out of the draft pool until a matching enabler is owned. Non-fusion Triggers stay gated until the barrel owns at least 2 Projectiles.

## ADR-004: 3-Act Branching Sky Chart & Strictly Horizontal Meta
- **Status**: The map part stands. The meta part (strictly horizontal, all 9 bosses from the start) is replaced by ADR-010.
- **Context**: Linear 16-stage campaign + Endless Dark stretched runs too thin and rewarded grind over run decisions.
- **Decision**: Each run traverses 3 branching Acts (Skirmish, Ace Elite, Sky Event, Bazaar, Field Hangar, Act Boss). All 9 bosses rotate cleanly across the 3 Acts. Meta progression is strictly horizontal: Pack 1 modules, 4th Starter Plane (Alchemist's Moth), and Solar Crown Ascension Ranks 0–5.

## ADR-005: Living Sky Chart Instead of a Free-Roam Overworld
- **Context**: The Sky Chart read as a node diagram. A free-roam overworld was considered, but flying around between fights adds travel time without adding decisions, and hides the route planning that makes branching Acts work.
- **Decision**: Keep the branching graph. Stops you can reach are live animated sprites, the rest are still ink drawings, and picking one flies your plane along the route for about a second (skippable, off with reduced motion). There is no reflex test on the map.

## ADR-006: The Player Flies the Sky Chart
- **Context**: ADR-005 flew the plane along the route after a click. In play the map still felt like a menu, because the player only picked and watched.
- **Decision**: The player steers the plane over a single-screen chart and lands by holding over an open stop. The graph still decides where they may land, so route planning is unchanged. Click and number keys keep the autopilot. No enemies, hazards or pickups on the map: crossing it must never cost more than a couple of seconds or carry risk. This replaces the last two sentences of ADR-005.

## ADR-007: Player Banking Frames Are Computed From One Painting
- **Context**: Only Barnaby had drawn turning frames, on a bronze plane that did not match his red one in the menus. The other three borrowed the enemy `wing_dive` poses, which folded their wings back even in level flight.
- **Decision**: All four planes use `bank_roll` (`src/game/bankFrames.ts`): five frames rolled from the plane's single painting at load, picked by sideways speed relative to the nose. A new plane needs one level top-down painting and no sheet. This is drawing only; `PlayerState.bank` and the hitbox are unchanged.
- **Pilot scale**: Every plane shows a small pilot in the cockpit. Barnaby uses his old bronze level frame repainted crimson; the painting with his head filling the fuselage is retired.

## ADR-008: A Won Fight Ends With The Plane Flying Out
- **Context**: The last kill cut straight to the next screen, and coins still in the air were lost.
- **Decision**: `src/game/engine/victoryExit.ts` holds the encounter open after the last kill: 0.8s to read "Skies clear" while loot flies in, then a 1.1s climb over the top edge. Bosses keep their own loot window and go straight to the climb. The player cannot be hurt or steer, and `onVictoryReady` fires once the plane is gone. Coins and repair rivets from the last kill now count. `run-sim` (60 full runs) measured about 16% more Scrip per run (533 to 617) with the same win rate (54 to 53 wins).

## ADR-009: Multicasts Pay for Every Extra Shot
- **Context**: Rank 0 was too easy. A recorded Broadhead run cleared all 3 Acts losing 2 Hull, with the Act 2 boss dead in 9s. Multicast damage multipliers sat near or above 1.0 while shot counts multiplied, so stacked upgraded multicasts reached ~36x the damage of a bare weapon. Enemy HP alone could not fix that without walling builds that never found a multicast.
- **Decision**: Every multicast, Base or `+`, costs per-shot damage (`0.60x`–`0.92x`), and `+` versions add shots instead of removing the cost. All four stacked at `+` now give ~10x. Act 2–3 enemy and boss HP rises to match. Iron Broadhead's Heavy Roll recharges in `1.50s` and Riveted Cowling gives `+12` Shield, about one early hit per fight, because the old values absorbed nearly all chip damage in Act 1.

## ADR-010: Rook Sits Down at the Card Table
- **Context**: Rook left the arena before every dive and strafe, so players spent much of the fight unable to hit him and slow builds dragged.
- **Decision**: Every phase includes a card table: a 0.95s telegraph, then 6.5–7.5s parked in the arena at the central anchor farthest from the player, open to fire. Phase 1 deals a coin spiral that reverses halfway, Phase 2 card rings with one gap that shifts each ring, Phase 3 both. He never rams at the table. It replaces Phase 1's second dive; the other phases add it to their existing attacks.

## ADR-011: Buster's Chart, Postmarks And A Little Permanent Strength
- **Context**: Everything was open after about two runs, so there was no reason to fly the tenth. Players also met all nine bosses, 39 modules and 34 relics at once, and the story had nowhere to happen.
- **Decision**: Runs pay Postmarks, which restore pages of Buster's chart at the Winghound Post. Pages open modules, relics, pilots and bosses, and carry the story. New players start with Barnaby, 18 modules, 12 relics and three fixed bosses. Permanent strength is allowed but small, never damage, capped by Ascension rank, and can be switched off. This replaces the meta half of ADR-004.
- **Accepted costs**: Early runs are a little easier because a small pool gives more duplicates. New sets may lower the win rate. Balance is tuned with everything unlocked. Version 1 saves are reset.
- **For now**: Pages meant to be opened by challenges are sold for Postmarks until the challenges exist (`docs/plans/long-term/M3_FIRST_TEN_RUNS.md`).
