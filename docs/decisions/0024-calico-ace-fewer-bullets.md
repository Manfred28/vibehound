# 0024 — Fewer Bullets from the Calico Ace

## Metadata
- **Date**: `2026-12-26`
- **Game/Balance Version**: `1.18.17`
- **Status**: `Accepted`
- **Affected Files**: `src/game/enemies/act1SkyArmada.ts`, `src/game/engine/aceMiniboss.ts`

## Context & Observed Data
Playtest feedback: Capt. Marigold "Ironpaw" (the Act 1 Calico ace) fires far too many bullets. Measured alone against a player who stands still, it kept 30 bullets in the air in phase 1 and 38 in phase 2. The other Act 1 ace, Duchess Gossamer, keeps 16 and 19.

## Decision
- Main volley `15 → 11` yarns: fan `7 → 5` (spacing `0.14 → 0.17 rad`), ring `8 → 6`.
- Broadside Flak fires `5 + 4` yarns in both phases. Phase 2 used to fire `7 + 6`; it still adds the Yarn Snare.
- HP, armor, damage, bullet speed, firing rate and the regular and Elite Calico are unchanged.

## Rejected Alternatives
- **Slower main volley** (`1.32 → 1.45s`): no measurable effect, because the signature maneuver resets the volley timer.

## Verification & Revisit Triggers
- Bullets in the air: phase 1 `30 → 23`, phase 2 `38 → 27`. Shots per second: `10.2 → 7.8` and `12.6 → 9.1`.
- **Revisit** if the ace still feels crowded: it remains denser than Gossamer.
