# 0046 — Phase 5c: Second Batch of Link Cards (Funnel, Crossfeed, Chain Letter, Alternator)

- **Date**: 2026-12-27
- **Balance Version**: `1.18.36`
- **Status**: Implemented

## Decisions
All four cards are `link: true` modifiers priced at `60` scrip and unlocked on Sheet 2 Chart page `P34` (**Pipework**):
1. **Funnel** (`funnel`): Reduces the prior gun to 1 shot (keeping single-shot damage; burst repeats not merged) and adds `+25%` (`+` `+35%`) damage per dropped shot to the next gun, capped at `+200%` (`+` `+280%`).
2. **Crossfeed** (`crossfeed`): Copies Ignite, Chill stacks, Acid stacks, and Charge+arcs from the prior gun to the next gun (stacks add up to 4 per hit). `Crossfeed+` works in both directions.
3. **Chain Letter** (`chain_letter`): Adds `+50%` (`+` `+65%`) additive damage per preceding trigger in the chain (`node.depth`). Idle if placed with no trigger before it.
4. **Alternator** (`alternator`): Placed in a gap with no trigger between two alternating guns. Both blocks share the longer reload (`maxReload / 2` each), ramp `+10%` per swap up to `+60%` (`+` `+15%` up to `+90%`, resetting after `1.5s` without firing) applied to both the gun and its triggered payloads, and rejoin so any trigger after them listens to both guns.
