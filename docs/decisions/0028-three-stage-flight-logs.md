# 0028 — Three-Stage Flight Logs, Bought Sets

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.21`
- **Status**: `Accepted`
- **Affected Files**: `src/game/challenges/*`, `src/game/engine/flightSky.ts`, `src/game/meta/chartPages.ts`, `src/game/persistence/saveMigration.ts`, `src/hooks/useFlightLog.ts`, `src/components/FlightLogScreen.tsx`

## Context & Observed Data
- Player report: logs feel too long, neither challenging nor engaging, a failure should not restart the whole log, and whole sets are locked behind them.
- In C1 to C5, C6, C9 and C11 the test pilot lost 0 to 5 Hull in most opening fights, and nearly every loss was in the last one or two. A failed C4 replayed 89s of fights that cost about 2 Hull.
- Logs held 14 of the 21 locked modules, including all of Bounce, Frost and Acid, and two of the three locked pilots.

## Decision
- Three stages (C8 four, C12 five). The second changes the twist and the third tests it. Hull is full at every stage except in C7.
- A lost stage is flown again by itself, and the stage reached is kept in the save. Gold needs every stage in one go. Second class comes after 3 losses of one stage.
- New bought pages: `P30` Bounce (10), `P31` Pippa and Lightning (13), `P32` Frost (12), `P33` Dr. Mottle and Acid (13). Logs keep one signature item, and open once their set is owned. Static Siphon moved from `P17` to `C2`.
- Other bought pages on sheets 1 to 5 cost 1 to 3 Postmarks less. The Crew Ledger is unchanged.
- Save version 3 hands the new page to everyone who had cleared its log.

## Reasoning & Trade-offs
- A retry makes every log easier to finish in the end, so each stage had to become dangerous on its own.
- Full Hull per stage: if a retry gave more Hull than a narrow win, losing on purpose would pay.
- The four new pages cost 48 Postmarks and the cuts give 26 back, so the whole chart costs 22 more.
- Pilots can no longer be tried in a log before they are owned.

## Rejected Alternatives
- Fly or buy the same page: the log would be the slow way to something a run pays for.
- Taking the last pick in C6 costs Hull: every plan with picks then did worse than none.

## Verification & Revisit Triggers
- `engine-trace` is identical, so normal fights did not change. Clear rates are in `docs/CHALLENGE_RULES.md`.
- Nobody has flown the new stages by hand. The pacing model in `PROGRESSION.md` was not run again.
- **Revisit Triggers**: players clear a second stage without noticing its rule, or finish the story with far more or fewer pages than Postmarks.
