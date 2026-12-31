# Flight Log Rules (`CHALLENGE_RULES`)

Flight logs are short sets of prepared stages, opened from their page on Buster's Chart. The design is in `docs/plans/long-term/CHALLENGES.md`.

1. **Built so far**: Easy `C10` The Sorting Room, `C5` Escort Duty, `C2` Express Delivery, `C9` Dead Stick, `C11` Keeping Time. Medium `C1` Return to Sender, `C4` Cold Front, `C3` Bad Chemistry, `C6` Empty Chamber, `C8` Buster's Last Flight. Hard `C7` Calloway's Ante, `C12` The Long Watch. Every log has one entry in `src/game/challenges/flightLogs.ts` and one chart page with `flight: true` and the same id.
2. **Same fight every time**: planned waves, a seeded spawn order, a fixed plane and modules. No loot, no Scrip, and only the relics the log lists.
3. **Three stages, 70 to 140 seconds of flying**: the first teaches the twist, the second changes it, the third tests it. Each stage says its own rule on the page before take-off and on the plaque (tested). C8 has four stages and C12 five.
4. **Hull is full again at every stage**, so each stage has to be dangerous by itself. At Rook's table (C7) hull is the money and carries over.
5. **Never touch the run**: a log keeps its own state (`flight.ts`). The saved run and its telemetry must be the same before and after.
6. **Pages are flown, not bought**: a first clear restores the page and pays 4, 6 or 10 Postmarks (Easy, Medium, Hard). Gold pays 3 more, once. Repeats pay nothing.
7. **A log holds one signature item, never a set or a pilot** (tested). The set is bought first (`META_RULES`), and its log opens with it.
8. **Failing**: only the lost stage is flown again, from the state it began in. The stage reached is kept in the save (`FlightRecord.checkpoint`) until the log is cleared or started over. A checkpoint the log no longer fits is dropped on load.
   - A restart or turning back in the air loses the stage. Leaving between stages loses nothing.
   - Gold needs every stage in one go. "Start over" brings it back in reach.
   - What carries over is topped up to a fair minimum for a retry: 60 Hull (C7), 60% of the barge (C5), 22s of clock per stage left (C2), 45s of spring (C12).
   - After 3 losses of one stage, Easy and Medium logs offer second class: +40 Hull, no gold.
9. **Rules live in `FlightRules`** (`types.ts`) on the encounter config. The engine must behave exactly as before when `flight` is absent; check with `npm run engine-trace`.
10. **Log rules**
   - Sorting (C10): the player always sees the barrel as it is built. Only `getFiringBarrel` turns it around. Every rule must have a layout with every usable slot filled and working (tested).
   - Bouncing (C1): an enemy bullet comes back once, at 0.75× speed, and only if it is at least 0.4s old. At most 60 enemy bullets at a time. From stage 2 a shot that has not bounced does half damage. Splash and chains are not reduced.
   - Betting (C7): the bet leaves the Hull before the duel and comes back double after a win, up to 160 Hull. A bet can never take the last of the Hull.
   - Barge (C5): one hull for the whole flight. Its ring repairs 2 Hull a second, up to 25 a stage. Losing it loses the stage. In stage 2 heavies and in stage 3 aces shoot at nothing else.
   - Clock (C2): carries across stages and stops between them. A bullet rolled through gives 1s, once per bullet, up to 15s a stage. From stage 2 every hit costs 3s. At zero it drains 2 Hull a second.
   - Engine (C9): guns fire for 1.6s after a roll. From stage 2 it is 1.1s, or 2.4s after a roll through a bullet.
   - Beat (C11): 4, 6 and 8 plain shots per beat. From the fifth on they land beside the plane. The beat changes length in stage 2 (four slow, four fast) and alternates in stage 3. The ring shows it without sound.
   - Front (C4): enemies are faster below four Chill. In stage 2 a gust empties every bar each 7s; frozen cats stay frozen. Freezing the boss over cancels his next attack.
   - Plate (C3): stops 80% of damage below five acid. In stage 2 an open plate grows back after 3s. The boss has three; a new one is sealed for 10s.
   - Empty slots (C6): a pick stays in for the whole flight. The first two squads swap on every other flight. Each empty slot adds 18% fire rate, against the bare plane.
   - Cloud and wind (C8): the cloud comes down from 10s to 35s, over 40% of the sky, and drains 4 Hull a second. A new wave pushes it back. The last stage is 45s of wind with nine parts to catch and nobody to shoot. Nyx flies beside the player, shoots at the enemy nearest the player's aim (9 damage every 0.5s, no crits or effects), and cannot be hit. Three seconds into the last stage she turns for home. She lives in `src/game/engine/wingmate.ts`.
   - Spring (C12): five bosses share 60s. Beating a boss winds it by 42s, up to 60s. Empty, the boss speeds up until it falls. The player picks the pilot; each has a set barrel and its own boss hull.
   - All but empty slots live in `src/game/engine/flightSky.ts`; empty slots are in `flight.ts`.
11. **Targets for the test pilot, clearing without a retry**: Easy 80%+, Medium 55–75%, Hard 15–35%. Measure with `npm run flight-sim`.

| Log | Flown how | Cleared | Gold | Seconds per stage | Hull lost per stage |
|:--|:--|--:|--:|--:|--:|
| C10 | Sorted well | 100% | 100% | 25/25/28 | 1/2/16 |
| C10 | Tidy, no eye for damage | 54% | 54% | 84/69/75 | 27/17/72 |
| C10 | Sorted at random | 37% | 0% | 99/90/89 | 31/27/87 |
| C10 | Sorted badly | 4% | 0% | 176/175/113 | 78/66/107 |
| C1 | Normal | 68% | 2% | 21/57/62 | 2/46/84 |
| C1 | Second class | 93% | – | 21/57/64 | 2/46/89 |
| C7 | Never bets | 19% | 0% | 57/56/44 | 41/41/31 |
| C7 | 20 on weak | 21% | 5% | 57/56/50 | 44/44/35 |
| C7 | 30 on weak, 10 on even | 11% | 0% | 57/51/48 | 48/46/42 |
| C7 | 30 on everything | 5% | 5% | 56/55/50 | 54/55/55 |
| C7 | 30 on strong | 10% | 2% | 55/51/39 | 46/43/34 |
| C5 | Normal | 84% | 27% | 18/30/44 | 1/1/0 |
| C2 | Normal | 85% | 4% | 22/26/33 | 0/7/35 |
| C9 | Normal | 95% | 1% | 18/40/51 | 1/32/53 |
| C11 | Normal | 91% | 0% | 15/22/31 | 1/6/43 |
| C4 | Normal | 69% | 69% | 16/36/31 | 0/12/77 |
| C3 | Normal | 59% | 56% | 16/30/38 | 0/6/78 |
| C6 | Takes nothing | 55% | 22% | 29/28/52 | 13/11/101 |
| C6 | Takes every marked one | 67% | 33% | 29/28/49 | 15/16/94 |
| C6 | Takes only the first marked | 52% | 13% | 29/29/54 | 15/16/106 |
| C6 | Takes every bad one | 17% | 10% | 38/45/78 | 26/27/114 |
| C6 | Picks at random | 34% | 21% | 33/36/64 | 17/17/106 |
| C8 | Normal | 82% | 82% | 33/33/32/47 | 11/10/54/37 |
| C12 | Barnaby | 29% | 29% | 42/27/48/44/45 | 75/82/48/50/57 |
| C12 | Bruiser | 27% | 0% | 51/29/53/51/51 | 72/87/43/37/78 |
| C12 | Pippa | 32% | 31% | 37/27/45/40/47 | 66/78/40/33/48 |
| C12 | Mottle | 38% | 38% | 40/25/46/44/44 | 68/72/32/44/58 |
| C12 | Tilda | 28% | 27% | 40/25/46/43/45 | 68/85/48/52/61 |

100 attempts per row, 2026-12-26 (C3, C4 and Mottle 2026-12-28, Tilda and C8 2026-12-31, C8 over 200), so a clear rate is good to about 10 points either way. Each stage starts from a slightly different spot. Without that, spawns are seeded and the pilot never hesitates, so most attempts were the same flight and the rates meant little.

**Known gaps**
- Nobody has flown the three-stage versions by hand yet.
- First stages are gentle on purpose. Second stages still cost the pilot little Hull in C2, C5 and C11. In C5 the barge pays instead.
- Gold is unproven on C11 (the pilot never rolls through bullets) and rare on C9 (it is silent 49% of the time, the goal is under 45%).
- C8's gold is as easy as clearing it for the pilot, which always sees the parts coming. A person will find it harder.
- The test pilot does not try for C1's gold, so 2% is luck.
