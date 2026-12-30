# Task: dedicated packs for Rook and Nyx, and a new attack for Solarius's Birman

You are working in the Winghound repo. Read `AGENTS.md`, `docs/ENEMY_RULES.md`, `docs/VISUAL_RULES.md` and `docs/decisions/0060-vault-king-pack.md` first. Commit `b4771c0` added the Vault King's pack and is the best example of everything a new cat touches.

## Goal

A boss's pack is the three regular cats (light, heavy, sniper) that fly in every fight of the act that boss leads. Two problems to fix:

- **Rook** (Act 1) has no pack and borrows the usual Act 1 cats.
- **Nyx** (Act 3) flies with two of **Solarius's** three light cats, so their acts feel alike.

The new attacks should mostly not be bullets. All nine special bullet movements are already in use; do not add more.

| Boss | Light | Heavy | Sniper |
|---|---|---|---|
| Rook | `card_partner` (new) | `card_bouncer` (new) | `card_dealer` (new) |
| Nyx | `void_sphynx` (unchanged) | `void_eclipse` (new) | `void_tuxedo` (exists, unused; new attack) |
| Solarius | `light_seraph_ragdoll` (unchanged) | `light_bastion_shorthair` (unchanged) | `light_oracle_birman` (one attack replaced) |

Out of scope: boss fights, Tortie's death blast, Calico's gust, and any other cat.

## How to work

Three separate PRs, in this order: **A. Rook**, **B. Nyx**, **C. Birman**.

Each PR has two stages:

1. **Prototype**: normal attacks only, with stand-in art (reuse an existing sprite) and the simulated pilot able to see them. Open a **draft** PR, say how to play it locally, and **stop for the user's playtest**. This is a deliberate exception to the "skip the review pause" rule in `AGENTS.md`.
2. **Finish**, after the user says yes: elites, aces, tricks, final art, tests, balance, docs. Then mark the PR ready.

If an attack is not fun or fair, say so and propose a change. Do not tune around a bad idea.

**How firm the specs are:** the user has seen Rook's in full. For Nyx and Birman they have only seen the core ideas; the numbers, elites, aces and tricks there are a first draft. Every number is a starting point. The dodge each attack asks for is the part to protect.

Dodge times below assume the slowest plane (291 px/s), 0.25s to react, an 8px hitbox and no roll. The sky is 1280 x 720. A roll must always pass through an attack unhurt.

---

## A. Rook: the card table

**One big attack at a time.** A live wire, a card wall and a set of lanes never overlap, with 0.6s between them, across all cats including guests. Warnings count as part of the attack. Filler shots continue. A cat's attack disappears when that cat dies.

### `card_partner`: light, 75 hull in Act 1

Two cats joined by a wire. Pair each with the nearest free Partner. One with no partner throws a floating poker chip (cannot be shot) and wires itself to that. It must work alone: it appears in odd numbers, as a lone elite, and as a guest.

| Beat | Time | What happens |
|---|---|---|
| Slack | 2.2s | Faint, harmless wire; each cat fires one aimed shot |
| Warning | 0.7s | Wire tightens and brightens, at least 180px from the player |
| Live | 1.6s | Up to 280px long, sweeps towards the player at 110 px/s, 10 damage, hits at most once |

- **Dodge:** go around an end (about 0.8s from the middle), or shoot either cat.
- **Elite:** wire up to 340px, turning at 0.8 rad/s while live.
- **Ace:** none; light cats never fly as aces in normal runs. It must still not break if spawned as one.
- **Trick, Hot Chip:** 0.6s warning, then a chip bounces three times, 0.7s apart, 70px radius. Each landing ring locks onto the player's position when that hop starts. Dodge: keep moving.

### `card_bouncer`: heavy, 160 hull, armoured

A wall of cards crosses the whole sky from top or bottom, with one gap.

| Beat | Time | What happens |
|---|---|---|
| Warning | 1.0s | The edge farther from the player lights up and the gap is marked |
| Sweep | 3.0s | 240 px/s, gap 150px wide, 13 damage, hits at most once |
| Rest | 6.5s | Two slow aimed cards every 2.4s |

- **Dodge:** line up with the gap. Its centre is at most 320px to the player's side: about 1.1s needed, at least 2.5s given.
- **Elite:** a second wall 1.1s later, its gap 220px over (about 0.8s to shift, or 1.0s with reaction time).
- **Ace, "Tiny" McGraw:** phase 1, *Cut the Deck*: walls from top and bottom with their gaps lined up. Phase 2: one wall goes down; only once it has passed does another cross sideways at 320 px/s. Space these out so two sets never overlap.
- **Trick, Shown the Door:** 1.3s warning, then shoves the player 200px straight away from him over about 0.35s. Harmless unless it pushes them into the edge (13 damage). Show an outline of where they will land. Dodge: get space behind you.
- **Events that hold the player in an area:** in Hold the Line and Airship Escort, the gap must pass through that area.

### `card_dealer`: sniper, 110 hull

Holds 300-400px away and plays three-card monte.

| Beat | Time | What happens |
|---|---|---|
| Deal | 0.9s | Three side-by-side lanes, 92px each, across the whole sky, player in the middle one; then locked in place |
| Reveal | 0.6s | Two cards fold away; the live one turns over and fills in |
| Strike | 0.15s | The live lane fires, 13 damage |
| Rest | 4.2s | Nothing |

- **Dodge:** wait for the reveal, then step into a folded lane (0.45s from the middle, 0.55s at worst).
- **Fair bluff:** at the reveal, the live lane is the player's own 60% of the time, otherwise another. The reveal never lies and uses shape, not only colour.
- **Elite:** five lanes, two live, never next to each other.
- **Ace, Queenie Vance:** also flies the Rival Ace Duel alone, so she fires three-card fans between hands. Phase 1: three hands in a row, each at a new angle, each finished before the next. Phase 2, *Find the Lady*: shows the live card 0.5s, swaps lanes twice (0.45s each), fires 0.5s later, with a glint on the live lane for the last 0.3s.
- **Trick, Switch Seats:** 1.0s warning with outlines at both spots, then the Dealer and the player swap places. The player's landing spot (80px circle) bursts 0.7s later. Dodge: leave at once. Do not start or finish the swap if a bullet or hazard is within 120px of the landing spot. This is the idea most likely to feel bad; cut it first and propose another.

---

## B. Nyx: eclipse

### `void_eclipse`: heavy, 600 hull in Act 3, armoured (new)

We called it "Umbra" while planning. **Do not use that name in the game**: the Maine Coon's ace is already "Admiral Umbra". Working name: Eclipse Chartreux.

It raises a black moon that casts a band of shadow from the cat, through the moon, to the edge of the sky. Everything outside the band is burned.

| Beat | Time | What happens |
|---|---|---|
| Moonrise | 1.2s | Band appears, 170px wide, its centre at most 220px sideways from the player |
| Flares | 1.2s | Three flares, 0.6s apart, the first as Moonrise ends. The band turns at up to 0.2 rad/s, slower if needed to stay under 120 px/s at the player |
| Rest | 6s | Three slow aimed shots |

- **Dodge:** get into the band (about 0.75s) and drift with it. 15 damage, at most one hit per eclipse.
- **Fairness:** other regular cats start no new attack from 0.5s before the first flare until the last one. Only one eclipse at a time. The band must always be inside the sky and reachable.
- **Look:** cool and dark inside, warm light outside. No full-screen white flash.
- **Elite:** four flares; the band reverses after the second.
- **Ace, Contessa Corona:** phase 1: two bands on opposite sides, either is safe. Phase 2, *Totality*: one last flare is inverted, 0.9s after the previous one, so the band burns and the light is safe. Mark it with a clear change of shape as well as colour.
- **Trick, Transit:** a row of moons (60px radius, 120px apart) spans the sky and crosses it at 130 px/s. Neighbours alternate full (hurts) and dark (harmless), swapping every 0.8s. Dodge: fly through a dark one (about 0.35s).

### `void_tuxedo`: sniper (bring back)

Handler is in `src/game/enemies/endlessDarkVoid.ts`. Today it dashes along the top of the sky and fires lances. New main attack, *Delayed Cut*:

| Beat | Time | What happens |
|---|---|---|
| En garde | 0.55s | Monocle glint; the dash line is shown, then locked |
| Dash | about 0.75s | Up to 460px, along a line passing 90px from the player on the side they are moving towards; leaves a thin, harmless cut |
| Hold | 0.6s | The cut brightens |
| Burst | 0.15s | The whole cut opens, 52px wide, normal attack damage |

- **Dodge:** do not cross the line too soon; if on it, step off (about 0.4s).
- Replace the shots fired during the dash. Keep one aimed lance at the end.
- **Elite:** two dashes that form a cross; both cuts burst together.
- **Ace, Count Midnight:** also flies the Rival Ace Duel alone. Phase 1: three cuts in a triangle around the player, bursting in the order drawn, 0.35s apart; the inside is safe. Phase 2: a fourth cut through the middle, bursting last. Keep lance volleys between sets.
- **Trick, Fencing Distance:** glides to about 230px from the player and plants his feet, then a 0.9s warning shows a ring from 130px to 330px around him. The sweep hits only inside that ring. Dodge: get closer or farther (about 0.65s).

### Nyx's pack and the default roster

- Add Nyx to `BOSS_PACKS`. **Leave `ACT_ROSTERS[3]` alone**: flight logs use it and must not change.
- `ascensionRanks.test.ts` checks that starting bosses keep the usual cats. Nyx is now a deliberate exception; Baron and Ignis are not.
- `light_bastion_shorthair` and `light_oracle_birman` stop being usual cats in Act 3, so they need a guest verdict there.
- Nyx is a starting boss, so this changes the default Act 3 for new players.

---

## C. Birman: Procession

Replace the closing circle in `light_oracle_birman`'s normal attack. Keep its sickles and its trick. **Do not remove the circle from Preceptor Aurelia or Solarius.**

The sky is split into ten 128px columns, which strike in a repeating beat of three: columns 1, 4, 7, 10, then 2, 5, 8, then 3, 6, 9.

- **Timing:** 0.9s warning, then six strikes 0.7s apart, each lasting 0.12s. Normal attack damage. The next group to strike is always clearly marked.
- **Dodge:** when your column is next, step into either neighbour (about 0.5s). The column that just struck is safe for the next two beats.
- **Only one Procession at a time.**
- **Elite:** the order reverses halfway. **Ace** (Rival Ace Duel): alternates columns with 120px rows, never both at once.
- Birman also flies in flight logs and as a guest, so both need checking again.

---

## Building notes

- **Unused hazards to build on:** `twinLinkConduits` (a damaging wire between two cats) and `empSqualls` (a sweeping wall with a gap). Nothing in the game spawns them today. The wall also jams guns, refills shields and boosts damage; the card wall must do none of that. The wire links two living cats only, so the poker chip needs new support. Their current damage labels start with `bounty.`; use the cat's own label.
- **New hazards** go in `HAZARD_REGISTRY` with update, draw and reset. Clean up when the owner dies and between waves.
- **A new cat touches:** `world/enemyTypes.ts`, `enemyRegistry.ts`, `enemies/scaling.ts` (hull class, drop rate), `enemies/enemyMeta.ts`, `sprites.ts`, `unitAnimations.ts`, `biomes.ts`, `runMap/nodeEncounters.ts`, `ascension.ts`, `tricks/`, and `engine/aceMiniboss.ts` (all under `src/game/`).
- **Aces:** in normal runs only heavies (elite stops) and snipers (Rival Ace Duel) fly as aces.
- **Tricks** follow rule 7 in `docs/ENEMY_RULES.md`: one at a time, own wind-up, a different dodge from the cat's main attack.
- **The simulated pilot** needs readers in `scripts/lib/pilotThreats.ts` and `scripts/lib/trickThreats.ts`, showing it only what a player can see. Without them, every balance number is meaningless. For the Dealer, it must not know the live lane before the reveal.
- **Player-facing text** uses plain words (rule 10 in `docs/UI_UX_RULES.md`). All names here are working names.
- **Art:** hand-painted gouache cats, seen from above, facing down, in the style of the existing sprites. If you cannot make final art, leave the stand-in, say so, and keep the PR a draft.
- `skills/winghound-enemy-design/SKILL.md` has useful design advice, but it names scripts that no longer exist (`mob-audit`, `balance`, `playtest`). Use the commands below.

---

## What to validate

### 1. Automated tests

- Each attack can be dodged with the move described above, at 291 px/s, after 0.25s, without rolling, including from corners and edges.
- Standing still gets hit where it should. Each attack hits at most as often as specified. Rolling through is always safe.
- Attacks vanish when their owner dies, and between waves.
- Big attacks in Rook's pack never overlap, even with two Bouncers, two Dealers or a guest.
- **Partner:** works in pairs, threes and alone, and when a partner dies mid-attack.
- **Bouncer:** the gap is always reachable and inside the sky, and passes through the held area in Hold the Line and Airship Escort. Guns and shields are untouched.
- **Dealer:** the revealed lane is always the one that fires; elite live lanes are never neighbours.
- **Eclipse:** the band is always reachable; other cats hold new attacks during flares.
- **Procession:** from any position there is a safe column on every beat.
- **Tricks:** each has a safe path and a failing path, as in `newTricks.test.ts`.
- Rook, Nyx and Solarius share no cats. Flight log rosters are unchanged.

### 2. Balance

Record results before and after, using the same seeds.

- **Pack against the cats it replaces:** hull lost and fight time in skirmishes and elite stops, at Ascension 0 and 3. Aim to stay within about 15%. If not, tune, or use `extraLight`, or explain why the difference is right.
- No single cat should cause more than about half of its pack's damage.
- **Guests:** `npm run stray-lab -- --kinds card_partner,card_bouncer,card_dealer`, then the same for `void_eclipse,void_tuxedo,light_bastion_shorthair,light_oracle_birman`. Follow rule 8 for close calls. Put each cat in `STRAYS` or `TOO_HARD_STRAYS` for every act where it is not a usual cat.
- `npm run run-sim`, and `npm run run-sim -- --asc 2 --runs 75`, before and after. No stalls, no NaN. For Nyx, report how the Act 3 win rate changes.
- `npm run flight-sim` for PR C, since Birman flies in flight logs.
- The simulated pilot is only good for comparisons. It cannot tell you whether something is fun.

### 3. Playtest by the user

Give exact local steps to reach each fight, then ask these:

| Attack | Question |
|---|---|
| Partner's wire | Do you notice it going live? Is it clearly different from Calico's rope trick? |
| Bouncer's wall | Is finding the gap interesting, or just a chore? |
| Dealer's lanes | Do you wait for the reveal? Does it feel like an honest bluff? Do you then wrongly expect Rook's own lanes to bluff? |
| Rook's pack together | Is it busy enough with one big attack at a time? Too hard for Act 1? |
| Eclipse | Is following the shadow fair with other cats around? |
| Delayed Cut | Can you tell when it will burst? Do you remember it is there? |
| Procession | Can you feel the beat, or do you have to stare at the markings? |
| Nyx against Solarius | Do the two acts now feel different? |
| Switch Seats | Exciting or annoying? |

Look at the game yourself first: check each attack on a desktop and a phone-sized screen, on its own background, with a full squad.

### 4. Before every push

`npm run lint`, `npm test`, `npm run build`, `npm run run-sim`. If you refactor shared engine code, also run `npm run engine-trace -- --out base.json` before and `-- --compare base.json` after.

## Done means

- Tests, balance results and the user's playtest answers are in the PR.
- `docs/ENEMY_RULES.md` (rule 4 at least) is updated, a decision record is added with measured numbers and listed in `docs/decisions/README.md`, and `BALANCE_VERSION` is raised.
- The final report says plainly what changed from this spec, what was cut, and what was not checked.
