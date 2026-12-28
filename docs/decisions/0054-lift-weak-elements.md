# 0054 — Lift the weak elements, and three more limits

- **Date**: 2026-12-28
- **Balance Version**: `1.18.44`
- **Status**: Implemented

## Context
Decision `0053` left three themed builds behind the plain one-gun stack: Act 1 fire (0.7x), Act 1 frost (0.5x) and Act 3 acid (0.7x). Hunting with the raised guns, and with more seeds, also found builds that `0053` had missed.

## Elements
| Module | Was | Now |
| --- | --- | --- |
| Incendiary Flare | 19 / 25 damage | 25 / 29 |
| Hoarfrost Needle | 8° spread | 4° |
| Vitriol Ampoule+ | 26 damage | 34 |
| Blight Wasp+ | 12 damage | 13 |

| Themed build | Before | After |
| --- | --- | --- |
| Act 1 fire | 0.7x | 1.0x |
| Act 1 frost | 0.5x | 0.9x |
| Act 3 acid | 0.7x | 0.8x |

**The needle mostly missed.** Raising its damage to 28 gave the same 0.9x, but Orbit Gimbal, Ring Volley and Burst Clock never miss and went from 4.5x to 7.0x in Act 1. The tighter spread leaves that build at 4.5x.

**Alkahest Catalyst+ stays at 1.2x damage.** 1.35x also fixed acid, but it is in the strongest Alternator builds and took them past 6x with Long Breech.

## Limits
| Cause | Before | Fix | After |
| --- | --- | --- | --- |
| Ricochet Fins+ let a Ball Lightning turn back 4 times, so rings of orbs piled up on the boss | 6.2x bare | An orb turns back at most twice | 4.2x |
| Clockwork Wingman took one gun of an Alternator pair, and the gun left behind kept the halved reload and the swap bonus | 6.5x | The pair ends | 3.1x |
| Split Manifold's second shot was free | 6.5x | Two shots at 85% damage each | 5.4x |

## Result
- Nine hunts, each holding a changed module: at most 4.9x (limit 5x). Act 3 sweeps of every retrofit and relic: at most 5.8x (limit 6x).
- `run-sim`, 160 runs per rank: Altitude 0 66% (was 62%), Altitude 3 44% (was 40%). Both are within the noise of 160 runs.
- Flight log C3: 64% over 120 flights, unchanged.

**Still weak**: Act 2 frost (0.76x), which was so before.

## Lab
- `--seed N` hunts other random builds. One seed per act is not enough: the 6.2x build did not show up in the hunts for `0053`.
- A sweep names the build behind a peak above 6x.
- New regression builds: `orbit ring`, `returning orbs`, `returning rails`.
