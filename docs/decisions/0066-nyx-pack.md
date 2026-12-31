# 0066 — Nyx flies with her own cats

## Metadata
- **Date**: `2026-12-31`
- **Game/Balance Version**: `1.18.57`
- **Status**: `Accepted`; the Chartreux's picture is a repaint of the Bastion Shorthair's
- **Affected Files**: `src/game/enemies/nyxPackCats.ts`, `src/game/engine/nyxHazards.ts`, `src/game/rendering/nyxHazardsRenderer.ts`, `src/game/tricks/nyxTricks.ts`, `src/game/engine/aceMiniboss.ts`, `src/game/runMap/nodeEncounters.ts`, `src/game/ascension.ts`, `scripts/lib/pilotThreats.ts`

## Context & Observed Data
- Nyx flew with two of Solarius's three cats, so their acts felt alike.
- All nine special bullet movements are in use, so the new attacks are not bullets. Spec: `docs/plans/BOSS_PACKS_PROMPT.md`, part B.

## Decision
- **Pack**: `void_sphynx` (unchanged, one extra per fight), `void_eclipse` (new, heavy), `void_tuxedo` (back, reworked). `ACT_ROSTERS[3]` stays, because flight logs use it.
- **Eclipse Chartreux**: a band of shade, 170px wide, at most 220px to the player's side. After 1.2s three flares burn everything outside it, 0.6s apart, 15 damage, one hit at most. The band turns at up to `0.2 rad/s` or 120px/s at the player.
  - Elite: a fourth flare, and the band turns back after the second.
  - Ace, Contessa Corona: the band runs both ways. In phase 2 a last flare, 0.9s later, burns the band instead; the moon becomes a sun, the band is striped and its arrows point outward.
  - Trick, Transit: a row of moons crosses the sky, full and dark by turns.
- **Eclipse Tuxedo**: his dash passes 90px from the player and leaves a cut that opens 52px wide after 0.6s. Then he aims one lance.
  - Elite: a second dash across the first; both open together.
  - Ace, Count Midnight: three cuts around the player open in the order he drew them. In phase 2 a fourth splits the middle.
  - Trick, Fencing Distance: he sweeps a ring from 130 to 330px around him.
- **One rule at a time**: from 0.5s before the first flare regular cats start no attack. No dash, trick or Rook attack starts while a moon is up, and 1.5s pass between two moons.

## Reasoning & Trade-offs
- **The lance has a drawn 0.4s wind-up** that locks 0.25s before the shot. Without it, it did 70–78% of the pack's damage.
- **Elite fights are easier than before**, on purpose. The old ones were led by Preceptor Aurelia, whose shots did about 60% of the damage. Nyx is the Act 3 boss every new player meets first.

## Rejected Alternatives
- **Without the extra Sphynx**: skirmishes cost a late pilot about a fifth less than before.

## Verification & Revisit Triggers
- 80 fights per row, Act 2 lab builds, the plane never falls. "Late" is the test pilot acting `0.2s` later.

| Fight | Hull lost, old cats | This pack |
|---|---|---|
| Skirmish, Asc 0 | 8.4 ± 1.6 | 6.0 ± 1.1 |
| Skirmish, Asc 0, late | 17.7 ± 1.9 | 18.5 ± 2.1 |
| Skirmish, Asc 3 | 11.0 ± 1.7 | 7.1 ± 1.4 |
| Skirmish, Asc 3, late | 21.0 ± 2.1 | 21.4 ± 2.1 |
| Elite, Asc 0 | 23.3 ± 2.2 | 9.3 ± 1.2 |
| Elite, Asc 0, late | 63.2 ± 4.4 | 38.1 ± 3.3 |
| Elite, Asc 3 | 27.5 ± 2.8 | 9.8 ± 1.4 |
| Elite, Asc 3, late | 70.3 ± 4.7 | 43.8 ± 3.6 |

- Fights last 2 to 3s longer in skirmishes, about the same in Elites.
- The Sphynx does 61–68% of the skirmish damage, more than the half we aim for: the test pilot dodges marked attacks almost perfectly.
- `nyxPack.test.ts` flies to the shade from nine places, walls and corners included, at 291px/s after 0.25s and without a roll, for regulars, elites and the ace.
- `stray-lab`, 600 flights, extra hull lost per skirmish (a cat fits below 2.5):

| Act | Chartreux | Tuxedo | Bastion |
|---|---|---|---|
| 1 | **2.49 ± 0.34** | 2.50 ± 0.34 | |
| 2 | **0.00 ± 0.31** | **0.37 ± 0.33** | |
| 3 | usual cat | usual cat | 7.08 ± 0.66 |

  The two Act 1 results sit on the limit. The Birman is judged in `0067`; until then she stays out of Act 3 (3.09 ± 0.60).
- `run-sim -- --asc 2 --runs 75`: 140 of 300 runs won, 139 before. In Act 3, hull lost per fight went from 7 to 6 in skirmishes, 23 to 19 in Elites, and stayed at 13 in Sky Events; the share of Elites won stayed at 88 to 89%. No stalls, no NaN.
- **Not played by hand yet.** Revisit if following the shade feels unfair with other cats around, if cuts are forgotten before they open, or if Elite fights feel too easy.
