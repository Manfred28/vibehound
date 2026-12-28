# 0053 — Rein in the strongest builds, and a lab that finds them

- **Date**: 2026-12-28
- **Balance Version**: `1.18.43`
- **Status**: Implemented

## Context
After the overhaul, average runs were fine but the best builds reached 9–15x the plain stack, against limits of 5x and 6x (with relics, retrofits or rares). The build lab did not see them: its random builds always put a trigger between two guns, it never held rares, and its retrofit sweep flew single-chain barrels that several retrofits cannot use.

## Where the damage came from
| Cause | Fix |
| --- | --- |
| Burst Clock repeats had no volley id, so crowded-hit falloff never counted them | Repeats belong to the volley they came from (also for Clockwork Wingman) |
| Ball Lightning zaps ignored falloff: up to 1,073 a second | A foe takes 6 zaps in full per 0.25 s, up to 32 at 35%, and no more |
| Dive-Siren bombs ignored falloff | They count, two hits each, because they cannot miss |
| Orbiting rings kept hitting | Falloff has two steps: half after 12 hits, a quarter after 24 |
| One Voltaic Choke nearly doubled every hit on a lone boss | A foe discharges at most every 0.3 s and keeps its Charge; the arc back into a lone foe deals 30% (was 45%) |
| On-Bounce fired at 40% power at worst | 20% |
| Rare guns turned one fat feed into a fat burn (19x with Alkahest Catalyst) | Their burns start from one shot |
| Alternator waits for the slower gun, which made Counterweight free | Counterweight is idle next to it |
| Full Salvo fired an Alternator pair at double rate | Reload comes from the guns; +25% (was +15%) |

## Numbers
| Module | Was | Now |
| --- | --- | --- |
| Thermal Overpressure+ | +95% against burning | +65% |
| Burst Clock+ | 0.72x per shot | 0.68x |
| Ring Volley+ | 0.6x per shot | 0.5x |
| Orbit Gimbal | +45 / +70% | +40 / +55% |
| Hoarfrost Needle+ | 23 damage | 21 |
| Hand-Me-Down | +15 / +22% | +12 / +18% |
| Alternator | +10% to 60 / +15% to 90 | +8% to 40 / +10% to 60 |
| Copy Press | copied the + too | copies the plain module; only Copy Press+ copies a + |
| Lone Wolf, Double-Stamped on a modifier | +50 / +100% of the module | +40% (counts still add half, rounded) |
| Double-Stamped on a gun or trigger | 70 / 60% echo | 45% |
| Wing Rack | free extra shot | the extra shot costs 25% damage |
| Prismatic Chamber | 2 Chill, 2 Acid | 1 each, and 30% less damage |
| Vitriol Ampoule | 16 / 23 damage | 18 / 26 |
| Acid burn | 34% of the hit | 40% |
| Cryo-Spire, The Big One, Queen Wasp | 20/27, 34/45, 16/21 | 26/35, 40/53, 22/29 |

## Result (Act 3, 8 bosses unless hunted)
| Build | Before | After |
| --- | --- | --- |
| Double-Stamped Pincer into Ball Lightning | 15.3x | under 2x |
| Ring Rivet, On-Bounce, Ball Lightning | 12.3x | 1.4x or less |
| Lone Wolf on the best one-gun stack (hunted) | 11.6x | 5.7x |
| Best build without relics, retrofits or rares (hunted) | 8–13x | 4.7x |
| Best with a rare (hunted) | broken | 5.4x |
| Best in the retrofit sweep, Act 2 / 3 | 9.7 / 7.1x | under 6x |

The plan asked for 1.3–1.8x from a retrofit that suits a build. Forked Trigger, Clockwork Wingman and Prismatic Chamber still give 2.0–2.5x on barrels with an idle second gun, which are weak without them (`wide ending` is 0.3–0.8x).

**Paid for it**: the Act 3 On-Bounce (2.3x to about 1.2x), frost (1.6x to 1.0x) and lightning (2.0x to 1.5x) themed builds. They stay at or above the plain stack.

## Win rates (`run-sim`, 160 runs per rank) and flight logs
| | Before the overhaul | `1.18.41` | Now |
| --- | --- | --- | --- |
| Altitude 0 | 59% | 63% | 62% |
| Altitude 3 | 30% | 39% | 40% |

Flight log C3 had drifted from 64% to 35% cleared, and to 25% here, so its boss has 1.4x hull (was 1.7x) and deals 1.7x damage (was 2x): 64% again. The other logs were flown 24 times a row, before and after, and show no clear drop.

**Still weak**: early fire (0.7x) and frost (0.5x), which these changes did not touch, and Act 3 acid (0.7x, was 0.8x).

## Lab
- A quarter of the gaps in random builds have no trigger. The hunt also starts from the regression builds.
- `--with a,b` puts modules, rares included, in every hunted build.
- The retrofit sweep flies two-gun, wide-ending and mods-behind barrels, every chamber for slot-based retrofits, and a filled reserve for Wing Rack.
- New regression builds: `copied burst`, `homing needles`, `orb storm`, `lone orb`, `spare rails`, `turn takers`.

**Revisit** when a hunt passes 5x, or 6x with relics, retrofits or rares. Two retrofits at once and Roll-Dump (the lab's pilot does not roll) are not covered.
