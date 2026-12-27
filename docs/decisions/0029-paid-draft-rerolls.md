# 0029 — Paid Draft Rerolls

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.22`
- **Status**: `Accepted`
- **Affected Files**: `src/game/runMap/draftReroll.ts`, `src/hooks/useRoguelikeRun.ts`, `src/components/NodeRewardModal.tsx`, `src/game/persistence/choiceLog.ts`, `scripts/lib/combatRun.ts`

## Context & Observed Data
- Four logged wins by a player: about 990 scrip earned and 280 spent per run. Simulated wins: 822 earned, 302 spent.
- Scrip could only be spent at a Bazaar. A run sees about two, a full shelf costs about 300, and players often route around them.

## Decision
- Any draft crate can be swapped for a new one: `100` scrip the first time, `125` the second, then no more for that crate. The next crate starts at `100` again.
- Free rerolls from the Crew Ledger go first and do not raise the price.
- A new crate keeps the node's guarantees. Before this, a free reroll in a Storm Front lost its `+` module.
- The flight recorder logs the price of every reroll.

## Reasoning & Trade-offs
- Drafts follow almost every fight, so scrip always has a use, and it competes with the next Bazaar and with Vault Key.
- Prices this high keep a reroll a choice: it costs about a third of a Bazaar shelf. The trade-off is that more scrip is left over than with cheap rerolls.

## Rejected Alternatives
- Rerolls at 25, 50 and 75: spent the most in the simulator, but the pilot rerolled so often that it starved its Bazaar visits.
- Halving in-fight coins: tightens the early Bazaar, where money is already short, and leaves most of the late pile.
- Paid extra Hangar jobs: works against decision 0020, which made tune-ups rarer.

## Verification & Revisit Triggers
- 200 simulated runs on the same maps, 4 planes at Ascension 0 and 2: wins 103 → 106 (noise), scrip left after a win about 550 → 180, 3.8 paid rerolls per won run. Bazaar spending per visit fell only slightly (128/139/122 → 116/122/117 by act). The pilot rerolls whenever a crate adds under 12% DPS and it keeps 100 in hand, so players will reroll less.
- `npm run run-sim` passes.
- **Revisit Triggers**: players still finish with more than 400 scrip, or stop visiting Bazaars.
