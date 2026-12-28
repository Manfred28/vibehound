# 0057 — A standout build for every element

- **Date**: 2026-12-28
- **Balance Version**: `1.18.47`
- **Status**: Implemented; replaces the On-Shatter numbers of `0056`

## Context
Act 2 frost was still weak (0.8x the plain stack), and the owner asked for at least one build per element that stands out and is done well. The build lab can now hunt builds of one element alone (`--element`). It showed two causes:

- **Frost:** On-Shatter, its own link, only fired on Frozen or Frostbound foes. A boss is Frostbound for 1.5 of every 7.5 seconds, so the link sat idle for most of a boss fight. Frost did better with On-Expire.
- **Fire and acid:** a burn or acid only remembers its strongest hit, so neither grew with the number of shots, and both faded by Act 3 (best hunted builds 1.9x and 2.0x).

Lightning already had its builds (2.2x, 2.2x, 2.5x).

## Decision
| Module | Was | Now |
| --- | --- | --- |
| On-Shatter Relay | fires on Frozen or Frostbound foes, 200 / 215% power, floor 35% | also on fully Chilled foes, 100 / 115% power, floor 10% like On-Hit; shots start at the foe's edge, not its centre |
| Incendiary Flare | only the strongest burn counts | burns add up, to 6 / 16 times one burn |
| Vitriol Ampoule | only the strongest acid counts, 18 / 34 damage | from 5 Acid stacks its acid grows to twice one hit, 18 / 27 damage |
| Funnel | next gun up to +200 / +280% | up to +75 / +105% |
| Boomerang Vane | a turn after a hit costs 40% damage | costs 70% |

Only these two guns stack. Payoff modifiers such as Thermal Overpressure+ sit in the strongest builds of every kind, so raising those would lift everything.

**Older holes closed on the way**, none caused by this change:
- Funnel with Ring Volley and Brass Nova: 7.0x through plain On-Expire, now 3.8x.
- Boomerang Vane on a fanned Rail Slug: 6.1x through plain On-Expire, now 5.0x.
- Vitriol Ampoule+ in an Orbit Gimbal ring: 5.9x with the 34 damage from `0054`, now 4.9x.

## Result
Standout builds (`STANDOUT_BUILDS`), against the plain stack:

| | Act 1 | Act 2 | Act 3 |
| --- | --- | --- | --- |
| Fire: one Incendiary Flare | 2.5x | 3.8x | 2.0x |
| Frost: Hoarfrost Needle, On-Shatter, Glacial Pincer | 3.5x | 2.5x | 3.2x |
| Acid: one Vitriol Ampoule | 1.9x | 2.0x | 2.2x |
| Lightning: Ball Lightning, then Arc Spark | 2.2x | 2.2x | 2.5x |

- Themed frost: Act 2 0.8x to 1.6x, Act 3 0.9x to 1.5x. Act 1 stays at 0.9x.
- Hunts with each changed module: at most 4.9x after the fixes, apart from the Boomerang barrel at 5.0x.
- One retrofit in the Act 3 sweep: at most 5.9x, but 6.3x for Double-Stamped on that Boomerang barrel.
- Win rates, 160 runs per rank: Altitude 0 65% (was 66%), Altitude 3 40% (was 44%), within noise. Fresh chart 106 of 120, unchanged.
- Flight logs over 100 flights: C3 59%, C4 69%, C12 with Mottle 38% (17% over 24 flights before), after raising their boss hulls and damage. C4's gold needs four frozen attacks (was six): `0056` had already put six out of the pilot's reach.

## Rejected Alternatives
- On-Shatter on full Chill at 200% power: 5.4x in Act 1, and 20x with two retrofits in Act 3.
- Flare+ to 40 burns: 5.8x in Act 2. Ampoule+ to 3 or 4 times one hit: up to 6.7x in mixed builds.
- Boomerang turns at 60%: that barrel still reaches 5.3 to 5.4x.

## Lab
- `--element fire|frost|acid|lightning` hunts builds of one element, by boss damage alone.
- The report shows the standout builds and says `NO STANDOUT` below 1.5x.
- New regression builds: `funnel nova`, `icy pincer`, `acid turns`, `acid ring`, `returning fan`.

**Not done**: nobody has played these builds. The lab measures boss damage and squad clears, not feel. Pairs of retrofits were not swept again.
