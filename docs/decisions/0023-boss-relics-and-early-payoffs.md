# 0023 — Boss Relics, Early Payoffs and More Retrofits

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.16`
- **Status**: `Accepted`; where boss relics come from is superseded by `0052`
- **Affected Files**: `src/game/ordnance/draftPool.ts`, `src/game/relics/bossRelics.ts`, `src/game/relics/relicOffers.ts`, `src/game/upgrades/airframeRetrofits.ts`, `src/game/chainCompiler.ts`, `src/game/runMap/routeFeatures.ts`, `src/hooks/useRoguelikeRun.ts`

## Context & Observed Data
- Elemental payoffs were hidden until their element was owned (ADR-003), so every card in a crate worked at once.
- Bosses left chambers and a retrofit, but nothing that was theirs. With 6 retrofits, the second boss offered 3 of the 5 left.

## Decision
- Crates always hold 3 modules. Storm Fronts held 4; now one of their 3 arrives as a `+`.
- An elemental payoff can be offered before its element if the run's module pool holds an enabler. The card says "You have no Acid yet". Triggers still need two projectiles.
- Elemental relics follow the same rule in Bazaars and as Marked Card's second relic. An ace's only relic always works.
- Nine boss relics, one per boss, named on the Sky Chart from the start of the act. Act 1 and 2 bosses always leave theirs; the Act 3 one comes from that act's first ace once the boss was beaten in an earlier run.
- Boss relic damage is measured in seconds of the barrel's estimated fire.
- Four new retrofits, 10 in all, still 1 of 3: Master Chamber, Wing Guns, Tail Gun and Long Breech.

## Reasoning & Trade-offs
- A card that does nothing yet is a bet the player can plan around, as long as the run can still pay it off.
- Showing the relic early makes the boss something to build towards.
- Rolling is almost free, so Yarn-Ball Cannon, Phase Echo and Angler Lantern rest for 3–4 seconds.
- The `+` card keeps Storm Fronts worth their extra Elite without a fourth card to read.

## Rejected Alternatives
- Two-card crates and 1-of-2 retrofits: tried first in this change. Without boss relics the pilot won about 8 to 14 points less, and at rank 5 stronger relics could not make up for it. Three cards are kept.
- Choosing the boss relic from several: the retrofit is already a choice at the same moment.
- Giving the Act 3 relic for the final boss: the run is over by then.
- Payoffs with no enabler in the run's pool: dead for good, not a bet.

## Verification & Revisit Triggers
- **Before / After Metrics** (test pilot, 240 runs per rank, all three planes, against `main` with Baron stops and two-phase aces): rank 0 49% → 48%, rank 3 29% → 33%, rank 5 23% → 28%. One sample is good to about 6 points either way.
- 7.3% of offered cards are payoffs without their element.
- The pilot rolls about once every 50 seconds and does not aim for webs or grazes, so it undervalues the relics that act on a roll.
- **Revisit Triggers**: Cracked Bell was the strongest relic for the pilot (about 60% against 42% without, at rank 3, at 0.8 seconds of fire; it is now 0.5 and was not measured alone again). Ranks 1, 2, 4 and 6 have not been measured since this change.
