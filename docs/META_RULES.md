# Starter Planes & Buster's Chart Rules (`META_RULES`)

1. **Five Distinct Starter Planes** (starting modules are listed in chamber order; the modifier always sits before its projectile so both work from the first shot):
   - **Barnaby's Terrier (`terrier`)**: 100 Hull, 1 Dash (`0.90s`), starts with `twin_barrel` + `rivet_bolt` + `lucky_aviator_scarf` (+10 Hull heal per clear).
   - **Iron Broadhead (`broadhead`)**: 120 Hull, 1 Heavy Roll (`1.50s`, clears up to 3 bullets), starts with `heavy_brass` + `flak_canister` + `riveted_cowling` (+12 Start Shield).
   - **Tesla Swift (`swift`)**: 80 Hull, 2 Dashes (`0.75s`, `+14%` cruise speed), starts with `deadeye_lens` + `arc_spark` + `slipstream_coil` (graze during dash fires Slot 1 free).
   - **Alchemist's Moth (`moth`)**: 95 Hull, 1 Dash (`0.88s`), starts with `rapid_breech` + `vitriol_ampoule` + `alchemical_condenser` (spreads Burn/Acid on kill).
   - **Clockwork Dachshund (`dachshund`)**: 110 Hull, 1 Dash (`0.95s`), `97%` cruise speed, starts with `homing_vane` + `clockwork_mine` + `twin_mainspring` (Clockwork Mines blow up twice and Gravity Vortices open twice, the second time at half strength; decision `0066`).
2. **Unlocks come from Buster's Chart** (`src/game/meta/chartPages.ts`, ADR-011):
   - Runs earn **Postmarks**, win or lose. Postmarks restore pages between runs at the Winghound Post. They are separate from Brass Scrip.
   - Only Barnaby is available at first. Sgt. Bruiser, Pippa, Dr. Mottle and Tilda Tock each join through a page.
   - A page may add modules, relics, a pilot, a boss or a small strength upgrade. A new module or relic must be in the starting pool or on exactly one page (tested). Boss relics are the exception: beating the boss opens them, on no page and for no Postmarks.
   - Pages with `flight: true` are restored by clearing their flight log, never with Postmarks (`CHALLENGE_RULES`). They hold one signature item each. Sets and pilots are always bought: Bounce `P30`, Lightning and Pippa `P31`, Frost `P32`, Acid and Dr. Mottle `P33`, Tilda Tock `P36` (once `P02` and `P09` hold her mines and vortices).
   - Everything unlocked is worked out from `restoredPages`. Do not store separate unlock flags.
3. **Permanent strength is small and capped by Ascension**:
   - Tier 1 (after the first Act 2 boss kill): `+5` Hull, and one draft reroll per run. The rest is the **Crew Ledger**, its own tab at the Post. A win at Ascension 1, 2, 3 and 4 opens a tier each.
   - `getRunStrength` turns what is bought and switched on into the numbers a run starts with. Challenges never read it.
   - All of it together may raise the win rate by at most 10 points at any rank. Measured at rank 5 before the route and hangar changes: 34% without, 42% with.
   - Never damage. Every upgrade can be switched off.
4. **Ascension ranks add up** (`src/game/ascension.ts`). Players see them as **Altitude**; code, saves and docs keep the old name. In the story, the music is slipping.
   - 1 Restless Sky: enemies from another region join every wave outside boss fights. The map rolls one kind per fight from its act's pool (`STRAYS`), the same for all its waves. Only cats that fly with a boss the player has beaten can come, never one that already flies in that fight, and no route meets the same stray twice in a row (decision `0062`).
   - 2 Loose Parts: aces carry a stray relic, a 4s shield or a slow burst when they fall. Boss recovery is 25%, not 40%.
   - 3 Bad Weather: one skirmish per act has flak or crosswind, named on the map. +2 damage per hit.
   - 4 Short Supply: Bazaar +15%, hangars repair 30% less, and one spare hangar per act is a skirmish. The one before the boss stays. Every enemy, bosses too, has 12% more Hull.
   - 5 The Music Stops: each boss adds one announced attack in its last phase (`engine/finalVerse.ts`). +4 damage per hit in total.
   - 6 New Tricks: every regular cat has a second attack with a different dodge (`src/game/tricks/`, rules in `ENEMY_RULES` 7).
   - Every rank must be harder than the last **with the ledger bought**. Test pilot, 450 runs per rank, 2026-12-26, with every boss's own cats: ranks 0, 3, 4 and 5 won 69, 54, 43 and 41%. One sample is good to about 5 points either way, so 4 to 5 is the step to watch. Rank 6 won 35% (300 runs). Ranks 1 and 2 were last measured before random hangar stations: 56 and 57% (150 runs each). Since Baron stops, two-phase aces (`0021`) and boss relics (`0022`), ranks 0, 3 and 5 win 48, 33 and 28% (240 runs each); the other ranks have not been measured again.
5. **The Post screen**: flight logs have their own tab, apart from pages that are bought. A tab with open pages nobody has looked at says "New" (`seenPages`). The chart never opens on a tab the player has not turned to themselves. Pages say that what they give is kept for good.
6. **Newcomer help**: an unbeaten boss loses 15% Hull after 2 losses to it and 30% after 4 (Act 3: after 1 and 2). It ends with the first win against it.
7. **Balance is tuned with the full chart unlocked.** A fresh chart only needs to be winnable.
8. **Story**: scenes are plain data in `src/game/story/`. `getDueScene` picks at most one per landing, and beats wait for each other (`BEAT_WAITS_FOR`). Before S9 nobody says keeper, key or winding (tested).
9. **Save Migrations**: All `localStorage` keys live in `src/game/persistence/storageKeys.ts` with versioned forward migration. Version 2 deliberately resets version 1 saves. Version 3 gives whoever had cleared `C1`, `C2`, `C4` or `C3` the bought page that now holds its set.
- **Squads by Altitude (Phase 3, Acts 2–3 only; Act 1 never changes)**: `getSquadRules(rank, act)` in `src/game/ascension.ts` drives early spawning (`<=3` alive/announced calls the next cat after `0.15s`, keeping the `0.9s` edge warning), arrival ward (`0.8s` at Altitude 3–4, `1.0s` at 5, `1.2s` at 6; `giveStrayRelic` keeps the longer ward), extra light cats per wave (`+1` at 5, `+2` at 6, skipped for bosses, duels, flight logs, and `armored_escort`), and squad hull (`+12%` at 4–5, `+25%` at 6).
