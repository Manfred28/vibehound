# 0025 — Taking Turns, the Trigger Lesson & Triggers from the First Crate

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.18`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/draftPool.ts`, `src/game/chainReadout.ts`, `src/game/pilotRadio.ts`, `src/components/PinnedBarrelDock.tsx`, `src/hooks/useRoguelikeRun.ts`, `src/App.tsx`, `src/game/persistence/saveMigration.ts`

## Context & Observed Data
- New players put projectiles back to back and never find out that triggers link them.
- Such guns take turns, so a slow second gun usually costs damage. Estimated DPS of the Terrier: starter barrel 111, plus Flak Canister 87, plus Homing Wasp 76, but starter → On-Hit → Flak Canister 231.
- The barrel rack drew one lit pipe over every chamber, linked or not, and gave no advice. Triggers were held back until the player owned two projectiles.

## Decision
- **Pipe**: one pipe per chain, with a gap between guns that take turns. A working trigger's nozzle lights up blue. Like before, phones do not draw the pipe.
- **Advice**: "Rivet Bolt and Flak Canister take turns. Put a trigger between them to fire both." It is not styled as a warning, because taking turns is allowed.
- **Trigger lesson**: until the player has flown a linked trigger, every crate opened with two or more projectiles and no trigger owned holds an On-Hit Relay. The first flight with a link gets one radio line. `MetaSaveState.triggerLinked` ends the lesson for good; older saves with a win skip it.
- **Triggers from the first crate**: the two-projectile gate is gone.
- `run-sim` never sets `teachTriggers`. Balance is not measured on a first run.

## Reasoning & Trade-offs
- The lesson repeats until it lands, because a player who passes on the card has not learned it yet.
- A trigger taken with one gun does nothing until a second gun arrives. The rack warns about it, and the next projectile is seated behind it.

## Rejected Alternatives
- A tutorial pop-up: decision `0010` removed those for breaking the flow.
- Linking neighbouring guns automatically: triggers would lose their purpose.

## Verification & Revisit Triggers
- `run-sim --runs 30`, before → after ungating triggers: Ascension 0 36/90 → 44/90, Ascension 3 15/90 → 23/90, fresh chart 66/90 → 72/90. Results per plane move both ways, so part of this is noise.
- Act 1 DeadDraft@N3 0% → 4.5%, against a limit of 5%: triggers waiting for a second gun.
- **Revisit Triggers**: DeadDraft@N3 reaches 5%, or new players still fly unlinked guns after the lesson.
