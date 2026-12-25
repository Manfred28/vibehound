# Flight Log Rules (`CHALLENGE_RULES`)

Flight logs are short sets of prepared fights, opened from their page on Buster's Chart. The design is in `docs/plans/long-term/CHALLENGES.md`.

1. **Built so far**: `C10` The Sorting Room (Easy), `C1` Return to Sender (Medium), `C7` Calloway's Ante (Hard). Every log has one entry in `src/game/challenges/flightLogs.ts` and one chart page with `flight: true` and the same id.
2. **Same fight every time**: planned waves, a seeded spawn order, a fixed plane and modules. No loot, no Scrip, no relics.
3. **Never touch the run**: a log keeps its own state (`flight.ts`). The saved run and its telemetry must be the same before and after.
4. **Pages are flown, not bought**: a first clear restores the page and pays 4, 6 or 10 Postmarks (Easy, Medium, Hard). Gold pays 3 more, once. Repeats pay nothing.
5. **Failing**: a loss, a restart in the air, or giving up between fights counts as one failed attempt. Leaving before the first fight does not. After 5 fails, Easy and Medium logs offer second class: +40 Hull, no gold.
6. **Rules live in `FlightRules`** (`types.ts`) on the encounter config. The engine must behave exactly as before when `flight` is absent; check with `npm run engine-trace`.
7. **Log rules**
   - Sorting: the player always sees the barrel as it is built. Only `getFiringBarrel` turns it around. Every rule must have a layout with every usable slot filled and working (tested).
   - Bouncing: an enemy bullet comes back once, at 0.75× speed, and only if it is at least 0.4s old. At most 60 enemy bullets at a time.
   - Betting: the bet leaves the Hull before the duel and comes back double after a win, up to 160 Hull. A bet can never take the last of the Hull.
8. **Targets for the test pilot**: Easy 85%+, Medium 55–70%, Hard 20–25%. Measure with `npm run flight-sim`.

| Log | Flown how | Cleared | Gold |
|:--|:--|--:|--:|
| C10 | Best order | 100% | 100% |
| C10 | Every slot working, damage ignored | 77% | 77% |
| C10 | Random order | 50% | 0% |
| C1 | Normal | 61% | 5% |
| C1 | Second class | 92% | – |
| C7 | Never bets | 24% | 0% |
| C7 | 20 on the weak hand | 25% | 2% |
| C7 | 30 on the weak hand, 10 on the even | 22% | 8% |

The test pilot does not try for C1's gold, so 5% is luck. A well-sorted C10 takes about 100 seconds of flying, less than the 5 minutes planned.
