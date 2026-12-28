# 0052 — Repair overhaul features that did not work

- **Date**: 2026-12-28
- **Balance Version**: `1.18.42`
- **Status**: Implemented

## Found
| Feature | Problem |
| --- | --- |
| Prismatic Chamber, Crossfeed | They set `appliesIgnite`, `appliesRime` and the like on a compiled gun. Bullets read other fields (`igniteDpsMult`, `rimeStacksOnHit`, …), so nothing changed: 405 boss DPS with and without Prismatic Chamber. |
| Slot-based retrofits | The boss screen never asked for a chamber. The collar went to the first filled one, where Prismatic Chamber does nothing unless it holds a gun. |
| Rare after a boss | `BossRewardModal` did not draw `moduleChoices`, but the rare was marked as offered for the run. |
| Linked Cryo-Spire and The Big One | Planted 210px past the enemy that set them off. |
| The Big One | Stayed where it was first planted, and measured its trip distance to the centre of a cat, so large bosses did not set it off. |
| Queen Wasp and The Big One | Ignored crit, elements, armor shred and every link but On-Hit and On-Expire. |
| Tail Gun, Wing Guns | Fed rare guns when those had no links. |
| Slow Burn | Only worked on the first gun of a chain. |
| Palindrome Feed | Its reversed pass left out Wing Rack and the chosen chambers. |

## Decisions
1. **Elements** are only changed through `ordnance/nodeElements.ts`, which sets the labels and the runtime fields together.
2. **Rare guns** strike through `blastEnemies` with a bullet that is not in the pool. They get crit, elements, shred, relic hooks and every link that suits them, once per strike, like other blasts.
3. **Planting**: a first gun plants where the plane aims (115–380px), a linked one where the shot landed. An unarmed mine moves when it is fed more than 1.5 radii away, as the spire does.
4. **Fit** (`gunFit.ts`): Homing Vane, Ricochet Fins, Pierce Choke, Orbit Gimbal, Boomerang Vane, On-Bounce and In-Flight do nothing for rare guns, and On-Expire nothing for the Queen. The dock says so (`ORD-R10`).
5. **Chamber picker**: tap a slot-based retrofit, then a chamber. `canFitRetrofitAt` allows guns for Prismatic Chamber and Clockwork Wingman, and any module but link cards for Double-Stamped. The dock warns when a later swap leaves the collar on something it does not work on.
6. **Rare cards** have an indigo and gold frame, a Rare seal and their own chime. The boss's rare can be left behind.
7. **`run-sim`** now offers rares and tries every chamber for slot-based retrofits, as the game does.

## Measured (build lab, 8 bosses, ratio to the plain stack)
| | Before | After |
| --- | --- | --- |
| The Big One+ linked, Act 2 / 3 | 0.1 / 0.3x | 0.9 / 1.2x |
| Cryo-Spire+ linked, Act 2 / 3 | 0.6 / 0.7x | 0.9 / 1.2x |
| Prismatic Chamber on a barrel with fire and acid payoffs, Act 2 | 0.8x | 3.3x |

Prismatic Chamber now gains far more than the 1.3–1.8x a retrofit should. That and the other outliers are the next PR.
