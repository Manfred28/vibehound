# 0021 — Smaller Crates and Boss Relics

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.14`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/draftPool.ts`, `src/game/relics/bossRelics.ts`, `src/game/relics/relicOffers.ts`, `src/hooks/useRoguelikeRun.ts`, `scripts/lib/combatRun.ts`

## Context & Observed Data
- Three cards per draft, all of them usable, made most picks easy. Elemental payoffs were hidden until their element was owned (ADR-003).
- Bosses left chambers and a retrofit, but nothing that was theirs.

## Decision
- A crate holds 2 modules. The opening draft and Storm Fronts hold 3 (Storm Fronts held 4). Boss retrofits are 1 of 2.
- An elemental payoff can be offered before its element if the run's module pool holds an enabler. The card says "You have no Acid yet". Triggers still need two projectiles.
- Elemental relics follow the same rule in Bazaars and as Marked Card's second relic. An ace's only relic always works.
- Nine boss relics, one per boss, named on the Sky Chart from the start of the act. Act 1 and 2 bosses always leave theirs; the Act 3 one comes from that act's first ace once the boss was beaten in an earlier run.
- Boss relic damage is measured in seconds of the barrel's estimated fire.

## Reasoning & Trade-offs
- A card that does nothing yet is a bet the player can plan around, as long as the run can still pay it off.
- Showing the relic early makes the boss something to build towards.
- Rolling is almost free, so relics that fire on a roll rest for 3–4 seconds.
- Accepted: rank 5 got harder, most of all for the Tesla Swift. Much of it is lost in Act 1, before any boss relic is owned, so stronger relics do not fix it.

## Rejected Alternatives
- Choosing the boss relic from several: it adds a choice where this change removes them.
- Giving the Act 3 relic for the final boss: the run is over by then.
- Payoffs with no enabler in the run's pool: dead for good, not a bet.

## Verification & Revisit Triggers
- **Before / After Metrics** (test pilot, win rate over all three planes): rank 0 67% → 68%, rank 3 51% → 51% (300 runs before, 180 after). Rank 5 41% → 32% (450 runs each): Terrier 36 → 35%, Broadhead 40 → 34%, Swift 47 → 27%. Fresh chart 409/450 → 406/450.
- Smaller crates alone, without boss relics: 59, 42 and 28% at ranks 0, 3 and 5.
- 7.9% of offered cards are payoffs without their element.
- The pilot rolls about once every 50 seconds and does not aim for webs or grazes, so it undervalues the relics that act on a roll.
- One of 540 runs stalled: the pilot kept missing one distant foe. No relic was involved.
- **Revisit Triggers**: rank 5 or Swift feel unfair in play; rank 6 has not been measured since this change; Cracked Bell was the strongest relic for the pilot (about 60% against 42% without, at rank 3, before its damage was cut from 0.8 to 0.6 seconds of fire).
