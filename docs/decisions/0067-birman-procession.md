# 0067 — The Birman calls a Procession

## Metadata
- **Date**: `2026-12-31`
- **Game/Balance Version**: `1.18.58`
- **Status**: `Accepted`
- **Affected Files**: `src/game/engine/processionHazard.ts`, `src/game/rendering/processionRenderer.ts`, `src/game/enemies/eternalLightCelestials.ts`, `src/game/ascension.ts`, `scripts/lib/pilotThreats.ts`

## Context & Observed Data
- Her closing circle is also the attack of Preceptor Aurelia and of Solarius, so the act repeated itself. Spec: `docs/plans/BOSS_PACKS_PROMPT.md`, part C.

## Decision
- **Procession** replaces her circle: ten 128px columns strike in a beat of three (1, 4, 7, 10, then 2, 5, 8, then 3, 6, 9). 0.9s warning, six strikes 0.7s apart, 0.12s each, 15 damage.
  - Elite: the order turns back halfway.
  - Ace (Rival Ace Duel): columns and 120px rows by turns, never both at once.
- One Procession at a time, with 3s of rest. Until then she throws her sickles. It never runs together with Nyx's eclipse.
- Her sickles and trick stay. Preceptor Aurelia and Solarius keep the circle.

## Rejected Alternatives
- **No rest between two**: two Birmans would keep the columns up for the whole fight.

## Verification & Revisit Triggers
- 80 fights per row on the same seeds, Solarius's pack, Act 2 lab builds, the plane never falls.

| Fight | Hull lost before | After |
|---|---|---|
| Skirmish, Asc 0 | 2.7 ± 0.8 | 3.7 ± 0.9 |
| Skirmish, Asc 3 | 4.0 ± 0.8 | 5.7 ± 1.2 |
| Elite, Asc 0 | 16.3 ± 2.3 | 17.4 ± 2.3 |
| Elite, Asc 3 | 19.9 ± 2.2 | 21.1 ± 2.8 |

- `flight-sim`: Buster's Last Flight 75% cleared before, 80% after (40 flights each, noise). Keeping Time is identical, since its cats only fire on the beat.
- `procession.test.ts` steps aside at 291px/s from every 20px of the sky without a roll, for regulars, elites and the ace.
- `stray-lab`, 600 flights: 2.19 ± 0.31 in Act 1, 2.61 ± 0.39 in Act 2, 3.06 ± 0.55 in Act 3, against a limit of 2.5. She moves from the Act 2 pool to the Act 1 pool. Both results are close to the limit.
- **Not played by hand yet.** Revisit if players have to stare at the markings instead of feeling the beat.
