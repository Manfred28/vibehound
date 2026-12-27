# 0032 — Lingering Shots Without Limits

## Metadata
- **Date**: `2026-12-27`
- **Game/Balance Version**: `1.18.25`
- **Status**: `Accepted` (replaces the vortex boss overlap cap of `0001`)
- **Affected Files**: `src/game/ordnance/emitBullets.ts`, `src/game/ordnance/updateBullets.ts`, `src/game/ordnance/zones.ts`, `src/game/ordnance/moduleCatalog.ts`, `scripts/lib/simPilot.ts`

## Context & Observed Data
- A player reported that On-Expire does nothing on Ball Lightning. The 3-orb limit deleted the oldest orb without firing it, and orbs that escaped the limit left the arena before their fuse ended.
- That limit also made fire rate work against the gun: faster shots deleted orbs sooner.
- The sim pilot kept 230–400px from enemies. Mines stop about 76px out and go off within 68px, so a barrel of mines alone looked far weaker than it is.

## Decision
- Ball Lightning and Clockwork Mines have no limit in flight. Mines last 5 s (was 5.5 s).
- Ball Lightning stays at one orb per cast, and its card says that extra shots make it stronger.
- An orb with an On-Expire link ends (or re-aims, with Bounce) at the arena edge.
- Overlapping Gravity Vortices add up in full, on bosses too. At most 6 are active, as before.
- The sim pilot closes to 60–130px when mines are its only guns.

## Reasoning & Trade-offs
- Lifetime and fire rate already bound how many orbs and mines are out.
- Late builds can now fill the arena with mines: up to 168 at once in the sims.

## Rejected Alternatives
- Real extra orbs from multicast: a late build beat bosses 4.5x faster than before, with up to 69 orbs.
- No limit on vortices: up to 200 active, and 1.9x the boss speed of today in a late build.
- Mines that last 2–3 s: most builds got weaker, as more mines ran out untouched.

## Verification & Revisit Triggers
- Fixed barrels in real fights with a pilot that cannot die, 6 seeds each, so read differences under about 15% as noise. Mean seconds to clear, before → after, boss / skirmish:
  - Ball Lightning, late multicast: 181 → 76 / 50 → 31. With On-Expire → Flak: 140 → 77 / 58 → 46.
  - Mines, late multicast, both at mine range: 101 → 64 / 46 → 40. At the old pilot range, before the change: 254 / 95.
  - Vortex, late multicast: 181 → 148 / 98 → 78.
- As On-Hit payloads of a late Rivet, mines were the fastest of the guns tried and did not change: 18 / 15, against Rail 21 / 16, Flak 26 / 20, Rivet 26 / 18, Siren 33 / 20.
- `run-sim`, after the change: 42/80 runs won at Ascension 0 and 3 together, no stalls, no NaN. No before run was made.
- **Revisit Triggers**: mine or orb builds dominate wins, frame rate drops in mine-heavy fights, or a new short-range gun needs its own pilot range.
