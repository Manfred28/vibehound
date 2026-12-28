# 0056 — Beam Falloff and On-Shatter Recharge

## Metadata
- **Date**: `2026-12-28`
- **Game/Balance Version**: `1.18.46`
- **Status**: `Accepted`; adds to `0053`
- **Affected Files**: `src/game/ordnance/emitBeam.ts`, `src/game/ordnance/relayCharge.ts`, `src/game/ordnance/moduleCatalog.ts`, `src/game/chainCompiler.ts`, `scripts/buildLab.ts`, `scripts/lib/labBuilds.ts`

## Context & Observed Data
`0053` left two retrofits at once untested. A run owns two in Act 3. Flying all 188 legal pairs, then hunting builds around the strongest ones, found two holes. Neither needed a pair to break the 6x limit, so the earlier single sweep (at most 5.8x) had missed them.

- **Beams** were the only gun whose hits skipped the falloff for crowded volleys. A ring of bouncing Rivets fired a full-power Prism Beam on every bounce.
- **On-Shatter** fired at full power on every icy hit, with no recharge. Prismatic Chamber or Wing Rack brings the frost without using a chamber.

## Decision
- Beam hits count toward the volley falloff like all others (half after 12 hits on one foe, a quarter after 24).
- On-Shatter recharges like the other fast links. It keeps at least 35% power (On-Hit keeps 10%), and its full power is 200 / 215% (was 135 / 145%), which pays frost builds back.

## Result (Act 3, against the plain stack)
| Build | Before | After |
| --- | --- | --- |
| Ring Rivet, On-Bounce, Prism Beam (`ring beam`) | 4.3x | 2.6x |
| ...with Wing Rack | 6.9x | 3.8x |
| ...with Double-Stamped | 8.4x | 3.6x |
| ...with Prismatic Chamber and Double-Stamped | 14x | 6.1x |
| Boomerang Rivet, On-Shatter, Brass Nova with Prismatic Chamber | 6.3x | 3.7x |
| ...with Prismatic Chamber and Double-Stamped | 10x | 5.9x |
| Themed frost, Act 2 / Act 3 | 0.76x / 1.0x | 0.78x / 0.9x |

- Best bare build in a new hunt: 4.5x. Best with one retrofit in the Act 3 sweep: 5.7x.
- Best pairs: mostly 5–6.6x, from stacked plain bonuses such as Overclocked Barrel with Long Breech. One barrel (Rivet, On-Crit, Brass Nova; 2.9x bare) goes higher: 8.1x with Two-Way Manifold and Prismatic Chamber, 7.0–7.5x with three other pairs. Its pairs give no more than their two halves multiplied, so none is changed here. The lab still flags them above 6x.
- Win rates (`run-sim`, 160 runs per rank): Altitude 0 66% and Altitude 3 44%, both unchanged. Flight log C4, the only one built on On-Shatter: 65% of 40 flights.

## Rejected Alternatives
- On-Shatter at the 10% floor: Act 3 frost fell to 0.7x and Act 2 frost to 0.6x.
- A Double-Stamped echo that repeats the Prismatic element instead of moving the cycle on: made no difference.
- Nerfing Wing Rack: its 6.9x came from the beam.

## Lab
- `--sweep pairs` flies every legal pair, in every chamber for slot-based ones, on every known build.
- Sweeps put guns in the reserve for Wing Guns, which had flown with an empty one.
- New builds: `ring beam` and `icy nova`.

**Open**: whether two retrofits get a higher limit than the 6x for one, or the strongest pairs are cut back.
