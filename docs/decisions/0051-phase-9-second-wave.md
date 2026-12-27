# 0051 — Phase 9: Second Wave Rare Modifiers & `--check` Gate

- **Date**: 2026-12-27
- **Balance Version**: `1.18.41`
- **Status**: Implemented

## Decisions
1. **Slow Burn** (`slow_burn`, rare modifier, Sheet 3 `P35`):
   - Burn ticks from the next gun trigger its `On-Hit` payload at normal recharge power.
   - **Written `ORD-R12` exception**: Burn ticks are secondary DoT damage and ordinarily cannot trigger links (`ORD-R12`). Slow Burn is granted a narrow exception: On-Hit links only, capped at 3 triggers per second globally (`world.slowBurnLastAt`), at normal relay recharge power, and never recursively from burns caused by Slow Burn.
2. **Copy Press** (`copy_press`, rare modifier, Sheet 3 `P35`):
   - Duplicates the non-rare, non-link modifier or multicast immediately to its left (`Copy Press+` copies it as upgraded `+`). Idle when placed after a gun, trigger, link card, or another rare.
3. **Open Circuit** (`open_circuit`, rare modifier, Sheet 3 `P35`):
   - The next `On-Hit` link ignores relay recharge and fires at fixed `50%` (`+` `65%`) power on every hit (`spendRelayCharge` and `computeLinkPowerStats`).
4. **Build-Lab `--check` Gate** (`scripts/buildLab.ts`):
   - Exits with code `1` if any regression build exceeds `5.0x` (or `6.0x` when `--retrofits` or `--relics` are passed).
