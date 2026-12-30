# 0063 — Rook's Card Table Pack

## Metadata
- **Date**: `2026-12-30`
- **Game/Balance Version**: `1.18.54`
- **Status**: `Accepted`
- **Affected Files**:
  - `src/game/world/enemyTypes.ts`, `src/game/world/hazardTypes.ts`, `src/game/world/worldTypes.ts`, `src/game/world/createWorld.ts`
  - `src/game/enemies/rookPackCats.ts`, `src/game/enemies/scaling.ts`, `src/game/enemies/enemyMeta.ts`, `src/game/enemyRegistry.ts`
  - `src/game/engine/hazardsSystem.ts`, `src/game/engine/hazardRegistry.ts`, `src/game/engine/enemyDeath.ts`, `src/game/engine/aceMiniboss.ts`
  - `src/game/tricks/rookTricks.ts`, `src/game/tricks/tricks.ts`
  - `src/game/runMap/nodeEncounters.ts`, `src/game/ascension.ts`, `src/game/biomes.ts`, `src/game/waveModifiers.ts`
  - `src/game/sprites.ts`, `src/game/unitAnimations.ts`, `src/game/rendering/hazardsRenderer.ts`
  - `src/assets/images/card_partner_1798634240899.jpg`, `src/assets/images/card_bouncer_1798634242903.jpg`, `src/assets/images/card_dealer_1798634245342.jpg`
  - `scripts/lib/simPilot.ts`, `scripts/lib/pilotThreats.ts`, `scripts/lib/trickThreats.ts`
  - `src/game/__tests__/rookPack.test.ts`, `src/game/__tests__/newTricks.test.ts`, `src/game/__tests__/aceMiniboss.test.ts`
  - `docs/ENEMY_RULES.md`, `src/game/version.ts`

## Context & Observed Data
- `boss_rook` (Act 1 pool) had his own biome (`the_back_room`) and boss fight, but every skirmish, elite stop, and sky event in a Rook act still flew with the default Act 1 pack (`tabby_scout`, `calico_bomber`, `siamese_sniper`).
- All nine special enemy bullet kinematics were already spoken for; adding non-bullet arena-hazard patterns keeps Act 1 readable and gives Rook's back room a distinct rhythm from Baron von Whiskers and Lady Arachne.

## Decision
- Added three Card Table cats to `BOSS_PACKS.boss_rook` (with `extraLight: 1`) and `THE_BACK_ROOM_BIOME`, backed by a shared **one-big-attack-at-a-time lock** (`cardTableCooldown = 0.6s` across all cats including strays, covering warnings and active attacks; every attack vanishes when its owner dies or between waves):
  1. **Card Partner (`card_partner`, Light, `75` hull in Act 1)**: pairs with the nearest free Partner, or throws an unshootable floating poker chip when flying alone (odd squads, lone elite, or stray). Reuses `twinLinkConduits` with `style: 'card_wire'`: `2.2s` Slack (faint harmless wire; aimed filler shots continue even while waiting on the lock), `0.7s` Warning (tightens at `>= 180px` from the player), `1.6s` Live (up to `280px` long, sweeps toward the player at `110 px/s`, `10` damage, hits at most once). **Elite**: up to `340px`, turns at `±0.8 rad/s` while live. **Ascension 6 Trick — Hot Chip**: `0.6s` warning, then a chip bounces three times `0.7s` apart (`70px` radius), each landing ring locking onto the player's position at hop start.
  2. **Card Bouncer (`card_bouncer`, Heavy, `160` hull in Act 1, Armoured)**: reuses `empSqualls` with `style: 'card_wall'` (no EMP jam, shield refill, or enemy overcharge). `1.0s` Warning on the edge farther from the player with a clearly marked `150px` gap (centred within `320px` sideways of the player, and routed through the held zone in Hold the Line and Airship Escort), `3.0s` Sweep at `240 px/s` (`13` damage, hits at most once), `6.5s` Rest firing two slow aimed cards every `2.4s`. **Elite**: a second wall `1.1s` later with its gap shifted `220px` over. **Ace — "Tiny" McGraw** (*Door Boss*, `#C8A96B`): Phase 1 *Cut the Deck* (simultaneous top + bottom walls with lined-up gaps), Phase 2 downward wall followed (only after it passes) by a sideways `320 px/s` wall, plus a 5-card fan fallback when the lock is busy. **Ascension 6 Trick — Shown the Door**: `1.3s` warning showing a dynamic landing outline, then shoves the player `200px` straight away over `0.35s`; harmless unless pushed into the arena edge (`13` damage).
  3. **Card Dealer (`card_dealer`, Sniper, `110` hull in Act 1)**: holds `300–400px` and adds `cardDealerLanes` in `HAZARD_REGISTRY`. `0.9s` Deal (three `92px` side-by-side lanes across the sky, player in the middle, locked at reveal), `0.6s` Reveal (two cards fold away; the live card flips and fills in — shape as well as colour — never lying; live lane is the player's own `60%` of the time), `0.15s` Strike (`13` damage), `4.2s` Rest. **Elite**: five lanes, two live, never adjacent (`b - a >= 2`). **Ace — Queenie Vance** (*House Croupier*, `#B63B3A`): also flies the Rival Ace Duel alone (wired via `rivalAceDuelHandler`), fires three-card fans between hands; Phase 1 deals three hands in a row at new angles (each finished before the next); Phase 2 *Find the Lady* peeks the live lane `0.5s`, swaps lanes twice (`0.45s` each), settles `0.5s` (with a glint on the live lane for the final `0.3s`), then strikes. **Ascension 6 Trick — Switch Seats**: `1.0s` warning with outlines at both positions, swaps the Dealer and player, then bursts an `80px` ring at the player's landing spot `0.7s` later; aborts before starting or before swapping if any enemy bullet or active arena hazard is within `120px` of the landing spot.
- **Final Art**: Added 1930s hand-painted top-down gouache sprites for `card_partner`, `card_bouncer`, and `card_dealer` in `src/assets/images/` and registered them in `UNIT_SPRITE_MANIFEST`.
- **Stray Pools (`src/game/ascension.ts`)**: Placed `card_partner` and `card_dealer` in `STRAYS[1..3]` and `card_bouncer` in `TOO_HARD_STRAYS[1..3]` per Rule 8 (`npm run stray-lab`).
- **Rule 4 & Dev Utility**: Updated `docs/ENEMY_RULES.md` Rule 4 to list Rook among the bespoke-pack bosses; kept the local-dev-only `?boss=<bossKind>` query parameter in `useRoguelikeRun.ts` (gated by `isDevSandboxEnabled()`) for playtesting specific boss acts.

## Reasoning & Trade-offs
- **Why `extraLight: 1` and continuous Partner Slack shots**: Before tuning, Rook's pack cleared `3.1%` faster in skirmishes and `12.5–12.8%` faster in elites than Baron's pack because waiting Partners stopped shooting while another cat held the card-table lock. Adding `extraLight: 1`, keeping Partner's `2.2s` Slack filler cadence ticking during lock waits, and giving Tiny McGraw a 5-card fallback brought clear times within `-8.5%` to `+10.0%` of Baron and balanced Elite damage across Bouncer and Partner (`38–58%` vs `29–42%`).
- **Why `SimPilot` hull loss stays lower than Baron's**: Because Rook strictly enforces one big attack at a time (`0.6s` breathing room) with crisp geometric telegraphs and low bullet density, an automated pilot that reads every hazard takes far less chip damage (`0–1.75` hull vs Baron's `1.25–33.25`). Meanwhile Rook's boss fight is substantially harder than Baron's (`14–16%` vs `14–16%` at Asc 0/2, and `48–49s` vs `22–25s` fight duration), keeping Act 1 clear pacing balanced without inflating regular-cat damage.
- **Why `card_bouncer` is in `TOO_HARD_STRAYS` for all 3 acts**: Full-sky card walls stack sharply with other packs' bullet patterns (`+2.53` to `+3.50` excess hull at 600 flights), pushing Act 2 from a borderline `2.13 ± 0.78` at 200 flights to a clear fail (`2.61 ± 0.43`) at 600 flights.

## Rejected Alternatives
- **Reusing EMP Squall side effects on Card Wall**: Jamming player guns or refilling enemy shields would turn a spatial gap-finding dodge into a punishing status check; card walls deal clean single-hit hull damage only.
- **Cutting *Switch Seats* upfront**: Kept it with the `120px` bullet/hazard abort check at both telegraph start and swap execution, plus unit test coverage, so human playtests can judge it directly before cutting.
- **Letting `card_partner` enter Warning while its solo poker chip crosses behind it**: Caught during Stage 1 visual playtest (`1280×720` and `390×844` views); fixed in `hazardsSystem.ts` by keeping the chip on its current perpendicular side during Slack and requiring `sep >= 140` before Warning (`>= 190` during Warning).

## Verification & Revisit Triggers
- **Headless Pack vs. Baron Benchmark** (Act 1 Skirmish & Elite, 24 flights each on identical seeds with `THEMED_BUILDS.early`, `SimPilot` reading all hazards & tricks):
  - Skirmish Asc 0: Rook `0.00` hull / `32.5s` (`+10.0%` time) vs Baron `1.25` hull / `29.5s` (`0` stalls).
  - Skirmish Asc 3: Rook `0.00` hull / `32.5s` (`+10.0%` time) vs Baron `1.50` hull / `29.5s` (`0` stalls).
  - Elite Asc 0: Rook `1.00` hull / `40.7s` (`-8.5%` time; `card_bouncer 58.3%`, `card_partner 41.7%`) vs Baron `26.75` hull / `44.5s` (`calico_bomber 86.0%`).
  - Elite Asc 3: Rook `1.75` hull / `45.1s` (`-5.0%` time; `card_bouncer 38.1%`, `contact:card_partner 33.3%`, `card_partner 28.6%`) vs Baron `33.25` hull / `47.5s` (`calico_bomber 89.5%`).
- **Rule 8 Stray-Lab** (Ascension 1, 200f initial + 600f close-call confirmation on seeds `1..600`):
  - `card_partner`: Act 1 `1.85 ± 0.52` (200f) -> **`1.52 ± 0.28` (`+6.7s`, 600f) -> `STRAYS[1]`**; Act 2 **`1.07 ± 0.67` (`+5.7s`, 200f) -> `STRAYS[2]`**; Act 3 `1.91 ± 1.22` (200f) -> **`2.02 ± 0.59` (`+5.5s`, 600f) -> `STRAYS[3]`**.
  - `card_bouncer`: Act 1 `2.91 ± 0.55` (200f) -> **`2.53 ± 0.33` (`+11.0s`, 600f) -> `TOO_HARD_STRAYS[1]`**; Act 2 `2.13 ± 0.78` (200f) -> **`2.61 ± 0.43` (`+8.1s`, 600f) -> `TOO_HARD_STRAYS[2]`**; Act 3 `2.55 ± 1.17` (200f) -> **`3.50 ± 0.63` (`+11.2s`, 600f) -> `TOO_HARD_STRAYS[3]`**.
  - `card_dealer`: Act 1 **`0.86 ± 0.46` (`+8.1s`, 200f) -> `STRAYS[1]`**; Act 2 **`-0.46 ± 0.54` (`+9.3s`, 200f) -> `STRAYS[2]`**; Act 3 **`-0.78 ± 1.14` (`+10.4s`, 200f) -> `STRAYS[3]`**.
- **`npm run run-sim`** (balance `1.18.54`, 200 draft runs + 80 combat runs + 30 fresh-chart runs; vs `1.18.53` baseline):
  - All 200-run draft invariants passed (`DeadDraft@N3: 1.00%`, `0` slot errors, `9/9` bosses, `50` modules), `0` stalls, `0` NaN, `19/30` fresh-chart wins (unchanged from `19/30`).
  - Asc 0 win rates: terrier `50%` (was `50%`), broadhead `60%` (was `80%`), swift `40%` (was `50%`), moth `70%` (was `70%`); Act 1 skirmish `2` hull / `34s` (was `2` / `33s`), `boss_rook` `12/12`, `48s`, `14` hull (`16%`, was `19`).
  - Asc 3 win rates: terrier `20%` (was `30%`), broadhead `50%` (was `40%`), swift `40%` (was `20%`), moth `40%` (was `60%`); Act 1 skirmish `6` hull / `43s` (was `5` / `41s`), `boss_rook` `12/12`, `49s`, `15` hull (`15%`, was `18`).
- **Ascension 2 75-run pass** (`--asc 2 --runs 75`, 300 combat runs across 4 planes, balance `1.18.54`):
  - `0` stalls, `0` NaN; win rates: terrier `51%` (`38/75`), broadhead `61%` (`46/75`), swift `31%` (`23/75`), moth `51%` (`38/75`).
  - Act 1: skirmish `532/532` clear (`42s`, `5` hull / `5%`), sky_event `321/356` (`47s`, `17` hull / `18%`), elite `121/122` (`52s`, `13` hull / `13%`), `boss_rook` `96/98` (`37s`, `14` hull / `15%`).
- **Revisit** if human playtests find *Switch Seats* disorienting (replace it with a non-teleport trick), if Dealer's bluff causes players to expect Rook's boss strafing lanes to bluff, or if Act 1 Rook skirmishes feel too quiet with the `0.6s` big-attack lock.
