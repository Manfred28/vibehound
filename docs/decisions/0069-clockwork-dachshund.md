# 0069 — Clockwork Dachshund, a fifth starter plane

## Metadata
- **Date**: `2026-12-31`
- **Game/Balance Version**: `1.18.60`
- **Status**: `Accepted`
- **Affected Files**: `src/game/airframes/starterPlanes.ts`, `src/game/relics/twinMainspring.ts`, `src/game/ordnance/zones.ts`, `src/game/ordnance/detonations.ts`, `src/game/world/ordnancePools.ts`, `src/game/meta/chartPages.ts`, `src/game/challenges/flightLogs.ts`, `src/game/story/*`

## Context & Observed Data
- The backlog asked for a Mine and Vortex specialist with a "double-zone" starter relic. No plane or relic was about placing things and waiting.
- Mines and vortices are chart modules (`P02`, `P09`), so a pilot built on them should not arrive before them.

## Decision
- **Plane**: 110 Hull, 97% speed, one roll (`0.95s`), `homing_vane` + `clockwork_mine`. Armed mines creep toward the nearest cat.
- **Twin Mainspring**: a Clockwork Mine blows up again `0.45s` later for half its damage, in the same place. A Gravity Vortex that closes opens once more with half the damage, pull and time.
  - The second one fires no links and never makes a third. A second mine blast is secondary damage (`ORD-R12`).
  - Second vortices still count toward the limit of 6, and give up their place before any the player fired.
  - The Big One is not doubled.
- **Tilda Tock** joins on `P36` Eight-Day Clock (13 Postmarks, sheet 2), once `P02` and `P09` are restored.
- **C12 crew**: `homing_vane`, `gravity_vortex`, `on_hit_trigger`, `twin_barrel`, `clockwork_mine`, boss hull `0.42`.

## Rejected Alternatives
- **`gravity_vortex` + `clockwork_mine` as the start**: the obvious pair, but two slow guns taking turns won 8 of 60 runs at Ascension 0.
- **Other modifiers before the mine** (32 runs each, Ascension 0): `twin_barrel` 31%, `rapid_breech` 22%, `heavy_brass` 16%, `homing_vane` 47%. Without homing, mines also stalled fights they could not reach (up to 6 of 32 runs).
- **Second zones at 60%**: 33% against 40% over 45 runs, so no gain that shows above the noise.

## Verification & Revisit Triggers
- `run-sim -- --runs 30`, wins by plane. The four existing planes flew the same maps before and after, with the same results.

| Plane | Ascension 0 | Ascension 3 |
|---|---|---|
| Terrier | 63% | 43% |
| Broadhead | 73% | 50% |
| Swift | 47% | 13% |
| Moth | 63% | 37% |
| **Dachshund** | **53%** | **13%** |

- Measured again with decisions `0066` to `0068` merged in: Dachshund 53% and 23%, Swift 47% and 17%.
- On other seeds (50 runs each) the Dachshund won 38% at Ascension 0 and 20% at Ascension 3; Swift won 38% at Ascension 0. The two are the hardest planes to win with.
- `flight-sim`, C12 over 100 flights: Tilda 28%, Barnaby 31%, Mottle 31%, Bruiser 22%, Pippa 18%.
- `engine-trace`: identical to before for the four existing planes.
- **Revisit** if hand-play finds the first fights slow, or when mines or vortices are retuned: both changes count one and a half times here.
