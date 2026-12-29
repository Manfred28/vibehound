# 0061 — Flak bursts at the target, Chaff is a real cloud

## Metadata
- **Date**: `2026-12-29`
- **Game/Balance Version**: `1.18.52`
- **Status**: `Accepted`
- **Affected Files**: `src/game/ordnance/flakBurst.ts`, `src/game/ordnance/chaff.ts`, `src/game/ordnance/emitBullets.ts`, `src/game/ordnance/updateBullets.ts`, `src/game/chainCompiler.ts`, `src/game/engine/playerUpdate.ts`, `src/game/ordnance/moduleCatalog.ts`

## Context & Observed Data
- Chaff felt bad to use. Its 105px cloud (135px upgraded) was compiled but read by nothing: it was a 10px shot. 53% of canisters cleared no enemy shot. It also took turns with the other guns, so Rivet with Chaff did 18 DPS against 50 for Rivet alone.
- Flak had become a shotgun that reached about 1040px, most of the sky. Its burst code was still there, switched off.
- Shots speed up in flight, so speed times lifetime understates range: Flak 585 against 1040px, Rivet 1092 against 2028px.

## Decision
- **Flak**: one shell per cast carries every pellet. It bursts 36px from an enemy, at 400px, or at the edge of the sky, and the pellets fly 100px on.
  - The shell hits nothing and fires no hit or expire links. The pellets are the gun's primary shots: crit, elements, modifiers and links all work on them. This is not an exception to `ORD-R12`, which already excludes a weapon's own blast (decision `0032`).
  - Extra shots add pellets, 360 Volley bursts in a circle, Boomerang turns the pellets. Orbiting pellets fly loose as before.
  - Damage per pellet 14 / 18 → 11 / 14, because now nearly all of them hit.
- **Chaff**: the cloud clears enemy shots within 105 / 135px. The limits stay: 4 / 7 per canister and 6 per second in all (`ORD-R2`). It passes through 2 cats.
- **Alongside**: Chaff that sets off nothing fires on its own clock and takes no turn. With a link, between an Alternator pair, or as the only gun it takes turns as before.

## Rejected Alternatives
- **A cloud that hangs for 2.2 s**: 2.9 instead of 2.5 clears per cloud, not worth the clutter.
- **Flak at 14 / 18 damage**: 1.5x the middle gun in Act 1.
- **Chaff with a link firing alongside**: a big payload would fire for free.

## Verification & Revisit Triggers
- Mean over bosses and squads in Acts 1–3, 10 fights each, test pilot:

| Barrel | DPS before | DPS after | Hull lost before | Hull lost after |
|---|---|---|---|---|
| Rivet | 50 | 50 | 12 | 12 |
| Rivet, Chaff | 18 | 56 | 15 | 7 |
| Rivet, Chaff+ | 23 | 61 | 10 | 4 |
| Orbit, Chaff+, Rivet | 16 | 53 | 13 | 6 |
| Flak | 44 | 60 | 13 | 11 |
| Flak+ | 75 | 114 | 11 | 11 |
| Rivet, On-Hit, Flak | 163 | 139 | 11 | 11 |

- Shots cleared per canister 0.8 → 2.1, canisters that clear nothing 53% → 30%.
- Build lab: Flak alone 0.9x / 1.0x / 0.8x the middle gun in Acts 1 / 2 / 3 (was 0.5x / 0.9x / 0.6x), linked 1.1x / 0.8x (was 1.4x / 0.9x). Strongest Act 3 builds found: 4.5x with Flak, 3.8x with Chaff.
- `run-sim`, 200 runs: 77 won before, 84 after, which is within noise.
- Nobody has played either by hand yet.
- **Revisit Triggers**: Rivet, On-Hit, Flak feels weak, Orbit with Chaff+ makes patterns safe to ignore, or every barrel wants a Chaff.
