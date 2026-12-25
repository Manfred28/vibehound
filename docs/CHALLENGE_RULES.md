# Flight Log Rules (`CHALLENGE_RULES`)

Flight logs are short sets of prepared fights, opened from their page on Buster's Chart. The design is in `docs/plans/long-term/CHALLENGES.md`.

1. **Built so far**: Easy `C10` The Sorting Room, `C5` Escort Duty, `C2` Express Delivery, `C9` Dead Stick, `C11` Keeping Time. Medium `C1` Return to Sender, `C4` Cold Front, `C3` Bad Chemistry, `C6` Empty Chamber, `C8` Buster's Last Flight. Hard `C7` Calloway's Ante, `C12` The Long Watch. Every log has one entry in `src/game/challenges/flightLogs.ts` and one chart page with `flight: true` and the same id.
2. **Same fight every time**: planned waves, a seeded spawn order, a fixed plane and modules. No loot, no Scrip, and only the relics the log lists.
3. **Never touch the run**: a log keeps its own state (`flight.ts`). The saved run and its telemetry must be the same before and after.
4. **Pages are flown, not bought**: a first clear restores the page and pays 4, 6 or 10 Postmarks (Easy, Medium, Hard). Gold pays 3 more, once. Repeats pay nothing.
5. **Failing**: a loss, a restart in the air, or giving up between fights counts as one failed attempt. Leaving before the first fight does not. After 5 fails, Easy and Medium logs offer second class: +40 Hull, no gold.
6. **Rules live in `FlightRules`** (`types.ts`) on the encounter config. The engine must behave exactly as before when `flight` is absent; check with `npm run engine-trace`.
7. **Log rules**
   - Sorting: the player always sees the barrel as it is built. Only `getFiringBarrel` turns it around. Every rule must have a layout with every usable slot filled and working (tested).
   - Bouncing: an enemy bullet comes back once, at 0.75× speed, and only if it is at least 0.4s old. At most 60 enemy bullets at a time.
   - Betting: the bet leaves the Hull before the duel and comes back double after a win, up to 160 Hull. A bet can never take the last of the Hull.
   - Barge (C5): one hull for the whole flight. Its ring repairs 2 Hull a second, up to 25 a fight. Losing it loses the flight.
   - Clock (C2): carries across fights and stops between them. A bullet rolled through gives 1s, once per bullet, up to 15s a fight. At zero it drains 2 Hull a second.
   - Engine (C9): guns fire for 1.6s after a roll, then stop.
   - Beat (C11): at most four plain shots per beat. The ring shows the beat without sound.
   - Front (C4): enemies are faster below four Chill. Freezing the boss over cancels his next attack.
   - Plate (C3): stops 80% of damage below five acid. The boss has three; a new one is sealed for 10s.
   - Empty slots (C6): a pick stays in for the whole flight. The boss pick costs the last repair. Squads 2 and 3 swap on every other attempt.
   - Cloud and wind (C8): the cloud comes down from 10s to 35s, over 40% of the sky, and drains 4 Hull a second. A new wave pushes it back. The last fight is 45s of wind with nine parts to catch and nobody to shoot.
   - Spring (C12): five bosses share 60s. Beating a boss winds it by 42s, up to 60s. Empty, the boss speeds up until it falls. The player picks the pilot; each has a set barrel and its own boss hull.
   - Empty slots add 25% fire rate each, against the bare plane. Below that, bad picks stop hurting; at 60%, good picks were no better than none.
   - All but empty slots live in `src/game/engine/flightSky.ts`; empty slots are in `flight.ts`.
8. **Targets for the test pilot**: Easy 85%+, Medium 55–70%, Hard 20–25%. Measure with `npm run flight-sim`.

| Log | Flown how | Cleared | Gold |
|:--|:--|--:|--:|
| C10 | Best order | 100% | 100% |
| C10 | Every slot working, damage ignored | 79% | 79% |
| C10 | Random order | 41% | 0% |
| C1 | Normal | 60% | 4% |
| C1 | Second class | 91% | – |
| C7 | Never bets | 25% | 0% |
| C7 | 20 on the weak hand | 21% | 4% |
| C7 | 30 on the weak hand, 10 on the even | 16% | 4% |
| C5 | Normal | 100% | 51% |
| C2 | Normal | 100% | 73% |
| C9 | Rolls when the guns stop | 100% | 0% |
| C11 | Normal | 100% | 0% |
| C4 | Normal | 68% | 53% |
| C3 | Normal | 61% | 39% |
| C6 | Every marked offer | 70% | 22% |
| C6 | No offers | 53% | 9% |
| C6 | Random offers | 34% | 15% |
| C6 | Every bad offer | 14% | 2% |
| C8 | Normal | 60% | 60% |
| C12 | Barnaby | 24% | 24% |
| C12 | Bruiser | 29% | 26% |
| C12 | Pippa | 21% | 21% |
| C12 | Mottle | 21% | 21% |

100 attempts per row, so a clear rate is good to about 10 points either way. Each fight starts from a slightly different spot. Without that, spawns are seeded and the pilot never hesitates, so most attempts were the same flight and the rates meant little.

**Known gaps**
- Nobody has flown these by hand yet. C5, C2, C9 and C11 never beat the test pilot, so they may be too easy.
- Gold is unproven on C9 (the pilot is silent 33% of the time, the goal is under 30%) and C11 (it never rolls through bullets).
- C8's gold is as easy as clearing it for the pilot, which always sees the parts coming. A person will find it harder.

The test pilot does not try for C1's gold, so 5% is luck. A well-sorted C10 takes about 100 seconds of flying, less than the 5 minutes planned.
