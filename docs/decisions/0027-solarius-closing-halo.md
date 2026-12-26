# 0027 — Solarius's Halos Close In

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.20`
- **Status**: `Accepted`
- **Affected Files**: `src/game/enemies/solariusBoss.ts`, `src/game/enemies/implodingHalo.ts`

## Context & Observed Data
- Oracle Birman and Preceptor Aurelia close their halos in on the player (`0026`), while Solarius still used expanding ones. The same ring in the same act needed the opposite dodge.

## Decision
- Solarius uses the closing halo (`spawnImplodingHalo`), starting at 240 px (255 in phase 3) and closing at 140 px/s (150). The opening is 72° wide, against 56° for the other two.
- He casts one at a time. Before, he cast two in phase 3 and at Crown III and above.

## Reasoning & Trade-offs
- A closing ring rarely hits. It holds the player in place while his bullets land, so it needs a wider opening and no second ring.

## Rejected Alternatives
- Two closing halos, one behind the other: the build without a trigger lost 20 of 60 fights at Ascension 3 instead of 4, and still more than before with a wider opening.
- One bullet fan fewer instead of one ring fewer: about the same result, but harder to read.

## Verification & Revisit Triggers
Fights lost by the test pilot, before → after:

| Build | Ascension 0 | Ascension 3 | Ascension 6 |
|---|---|---|---|
| Rivet and Rail Slug without a trigger (about 70s) | 5% → 2% | 10% → 14% | 53% → 59% |
| Rivet → On-Hit → Rail Slug (about 26s) | 0% → 0% | 0% → 0% | 2% → 0% |

120 to 240 fights per cell for the first build, 60 for the other. Identical runs differ by several points.
- **Revisit Triggers**: Solarius beats players far more or less often than Nyx and the Maw.
