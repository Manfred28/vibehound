# Milestone 3 build spec: First ten runs

What gets built from [PROGRESSION.md](PROGRESSION.md) and [STORY.md](STORY.md) first. Where this differs from those docs, this file wins until Milestone 4.

## What the player gets
1. A run ends. The debrief shows the Postmarks earned, then the plane lands at the **Winghound Post**.
2. Odile talks, a story scene plays if one is due, and Buster's chart is on the desk.
3. Postmarks restore pages. Pages add modules, relics, pilots, a little strength, or a new boss.
4. **Fly** starts the next run with the last pilot and rank. Two presses from the end of one run to the next.

## Save (`META_SAVE_VERSION` 2)
Older saves are thrown away, together with any unfinished run. Sound and control settings stay; seen boss conversations are cleared because their text changed.

| Field | Meaning |
| --- | --- |
| `postmarks` | Unspent |
| `restoredPages` | Page ids bought. Everything unlocked is worked out from this list. |
| `bossKills`, `bossLosses` | Per boss. A boss with no kills is a newcomer. |
| `playedBeats` | Story scenes already seen, in order. Also the logbook. |
| `disabledUpgrades` | Strength upgrades switched off |
| `lastPlaneId`, `ascensionByPlane` | What **Fly** uses |
| `lossStreak`, `lastLandingAt`, `lastLanding` | For Odile's lines, and so a reload still shows the last result |

A run stores the module and relic pools, hull bonus and rerolls it started with, so buying a page never changes a run in progress. Quitting a run from the map lands it: whatever was earned is paid. A run with no fight finished pays nothing and does not count when it is abandoned.

## Pages in this build
All 39 modules, 34 relics, 4 pilots and 9 bosses can be reached.

| Kind | Pages |
| --- | --- |
| As designed | P02, P03, P04, P08, T1a, T1b, P07, P20, P09, P13, P21, P17, P27 |
| Changed | P22 gives its modules without S7. P24 needs P22, and gives the Maw without Deep Salvage. P27 gives Solarius without Wider Bench. |
| **Bought for now, challenges later** | C10 6, C5 8, C1 12, C2 16, C9 10, C11 10, C4 14, C3 16, C6 12. Same gate and reward as the challenge. |

A page is in one of four states: restored, open (affordable or not), sealed (gate shown in words), or on a torn sheet (outline only). A page with its own gate opens even when its sheet is still torn.

## Bosses
- The pool of an act is its starting boss plus every boss woken there.
- An unbeaten woken boss is always the boss of its act. Otherwise the act picks at random among its unlocked bosses.
- One unbeaten newcomer at a time.
- Losing to an unbeaten boss lowers its hull: 15% after 2 losses, 30% after 4. In Act 3 after 1 and 2.
- Ascension rank rules do not change.

## Story in this build
S1, S2 (and the merged first-win version), S3 and S5. Bruiser, Pippa and Mottle joining. Survey notes on the pages. Odile's after-run lines, waiting line for Rook and week-away reminders. New first meetings for the Baron, Ignis, Purrdition, Rook and the Vault King. The Maw and Solarius use their neutral lines, because their real ones give away scenes that are not built yet. Nyx's lines for the first three stages of the story.

Scenes are triggered by state ("Purrdition is beaten and S4 has not played"), so S4 and later will catch up by themselves for anyone who gets ahead of them.

## Done when
- Unit tests cover earning, buying, gates, pools, newcomer rules, scene order and the save reset.
- Every module, relic, pilot and boss is reachable through pages (tested).
- `lint`, `test`, `build` and `run-sim` pass; `run-sim` also reports a fresh chart, as a sanity check that new players can win.
- The loop has been played in the browser at desktop and phone-landscape sizes.
