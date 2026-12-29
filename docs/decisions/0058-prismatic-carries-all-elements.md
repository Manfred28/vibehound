# 0058 — Prismatic Chamber carries all four elements at once

- **Date**: 2026-12-29
- **Balance Version**: `1.18.49`
- **Status**: Implemented; replaces the element cycle of `0048` and the 30% cost of `0053`

## Context
The retrofit put one element on each volley, in turn, and cut the gun's damage by 30%. The owner found it underwhelming. Payoffs want two things at once (Burning and hit now, full Chill and hit now), which a cycle rarely gives. On barrels that were already strong it was a loss: `acid turns` fell from 4.0x to 3.1x and `homing needles` from 4.3x to 3.5x.

## Decision
Every hit from the collared gun Ignites and adds 1 Chill, 1 Acid and Charge (a gun keeps its own higher stacks), for **25% less damage**. The elements are now compiled onto the node by `giveAllElements`, so the barrel readout shows them and Crossfeed can pass them on.

## Result
Boss damage against the plain stack, the gun in the last chamber unless noted:

| Barrel | Without | Cycle, -30% | All, -30% | All, -25% | All, -20% | All, -15% | All, no cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Act 1: Heavy Brass, Rivet | 0.7x | 1.1x | 1.4x | 1.5x | 1.6x | 1.7x | 2.1x |
| Act 2: fire and acid payoffs, Rivet+ | 0.9x | 1.5x | 1.6x | 1.7x | 1.8x | 1.9x | 2.2x |
| Act 3: On-Shatter Nova (first gun) | 0.4x | 2.1x | 2.1x | 2.1x | 2.1x | 2.1x | 2.2x |
| Act 3: acid turns | 4.0x | 3.1x | 3.1x | 3.4x | 3.6x | 3.8x | 4.2x |
| Act 3: payoffs on Incendiary Flare+ | 4.5x | — | 5.1x | 5.3x | 5.7x | 5.9x | **7.0x** |
| Act 2: payoffs on Incendiary Flare+ (hunted) | 4.0x | — | — | 5.7x | **6.1x** | — | — |

The limit with one retrofit is 6x. No cost, and 20% in Act 2, go over it.

## Rejected Alternatives
- No cost, or 15 to 20%: see above.
- 2 stacks of Chill and Acid: `0053` had already cut these to one.

**Not done**: nobody has played it. It is still a small loss on barrels built around one element (`acid turns`). Pairs were swept on the Flare barrel only, at a 15% cost: the best pairs, with Long Breech or Double-Stamped, reached 7.6x, next to 7.1x for those two without it.
