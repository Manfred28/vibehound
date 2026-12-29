# The Vault King's Pack

**Status**: spec, nothing built. Numbers are first guesses, checked by geometry only, not by play or simulation.

The Vault King (`boss_vault_king`, Act 2 pool) brings his own cats to every fight of the act he leads, in place of the magma cats. Each one asks a different question.

| Cat | Kind | Role | Question |
|---|---|---|---|
| Copper Munchkin | `vault_munchkin` | Light | Where are you standing? |
| Strongbox Persian | `vault_persian` | Heavy | When do you cross? |
| Compound Korat | `vault_korat` | Sniper | How far away are you? |

## Shared rules

- **Bullet speeds** below are what the player sees. `spawnEnemyBullet` multiplies by `1.15`, so pass the speed divided by 1.15.
- **Damage** comes from `getScaledEnemyAttack`; nothing here adds its own. Act 2: regular shot 13, heavy or sniper shot 15, Elites +2.
- **Hull** comes from the flat table. Act 2: Munchkin 160, Persian 335, Korat 235, Elite 780, Ace 3600. The Persian is armoured, as every heavy cat is.
- **Fire budget**: the usual 3 attackers at once. No cat gets an exception.
- **Reading gold on gold**: each shot has its own shape as well as its colour.
  - Recalled coins: round, with a pale thread to their cat.
  - Bars: a long rectangle.
  - Growing coins: a thick dark rim and a ring at their final size.

## 1. Copper Munchkin (light)

A short-legged cat in a coin-purse plane. It throws its money and wants it back.

**Movement**: strafes at up to 195px/s, 230–330px from the player. Radius 20, Elite 25.

**Attack: Call It In**

| Beat | Time | What happens |
|---|---|---|
| Wind-up | 0.45s | The purse opens and glints. Aim follows the player, then locks. |
| Throw | 1.0–1.7s | 3 `gold_coin` at -0.35, 0 and +0.35 rad, 265px/s. They brake over the last 0.25s and stop 70px beyond the player's distance at launch, kept within 220–420px. |
| Hang | 0.7s | Coins stand still. Threads appear at once and brighten over the last 0.35s. The cat slows to 35% speed. |
| Recall | up to 1.6s | Coins fly to the cat at 320px/s, following it. They vanish on reaching it. |

- **Cooldown**: `max(2.6, 3.2 - wave * 0.08)`, counted from the throw.
- **Dodge**: stand between two threads, or outside them. At 330px there is about 90px of room on each side of the middle thread.
- **If the cat dies**: its coins fall, turn grey and stop hurting at once. The threads must still be dodgeable without a kill, because auto-aim picks the target.
- **Hanging coins hurt**, but fade within 0.25s if they come to rest within 92px of the player, as Weaver mines do.
- **Elite**: 5 coins at 0.3 rad apart. The middle and outer coins return after 0.7s, the other two after 1.15s.

**Ascension 6 trick: Coin Roll** (stay off the walls)
- Wind-up 0.9s: a dashed track lights up along the whole edge of the sky.
- One huge coin (radius 46) rolls a single lap at 620px/s, about 6s. It covers the outer 92px.
- It starts at the wall point farthest from the player. The cat goes back to fighting once it rolls.
- It hurts once at most.

## 2. Strongbox Persian (heavy)

A wide, grumpy cat in a flying safe. Slow, armoured, and hard to get around.

**Movement**: drifts at up to 90px/s, 300–390px away. Radius 27, Elite 32, Ace 41.

**Attack: The Ladder**

| Beat | Time | What happens |
|---|---|---|
| Wind-up | 0.6s | The safe door swings open and a line marks the bar's path. |
| Fire | - | One `bullion_bar` along the line at 150px/s. |
| Rungs | every 0.73s | Every 110px the bar drops a `gold_coin` to each side, drifting outward at 90px/s for 3.5s. 6 drops, then the bar flies on alone. |

- **Cooldown**: 4.5s, so a Persian never has two bars dropping coins at once.
- **Dodge**: cross between two rungs (about 80px of room) or behind the bar.
- **Fairness**: a drop is skipped when the bar is within 60px of the player. The bar shakes for 0.2s before each drop.
- **Most coins in the air**: 10 per bar.
- **Elite**: each drop puts both coins on one side, at 90 and 140px/s, and the side alternates. The way through zigzags.
- **Ace**: *Madam Tumbler*, "Keeper of the Combination", accent `#D4AF5F`. Signature **Double Ladder**: two bars at -0.45 and +0.45 rad, their drops half a step apart. Phase 2 changes the angles to ±0.3. Needs its own case in `aceMiniboss.ts`.

**Ascension 6 trick: Lock-In** (get out through the door)
- Wind-up 1.0s: a dashed 300px square appears around the player, with a 90px door on the side nearest the middle of the sky.
- The walls turn solid and hurt once (60%) if touched. The door stays open 1.3s.
- When it shuts, anyone inside takes a full hit, and the box disappears.
- It teaches the King's lockbox: gold walls mean leave.

## 3. Compound Korat (sniper)

A thin grey accountant cat. Its shots earn interest.

**Movement**: holds 310–400px away and picks a new spot after each volley. It does not run from a player who closes in. Radius 21, Elite 25, Ace 34.

**Attack: Interest**

| Beat | Time | What happens |
|---|---|---|
| Wind-up | 0.6s | Three thin lines, each widening where its coin will grow. Aim locks for the last 0.2s. |
| Fire | - | 3 coins at -0.42, 0 and +0.42 rad, 230px/s. |
| Growth | from 220px | Radius 8 until 220px, then +0.4px for each px flown, up to 75. Damage never changes. |

- **Cooldown**: `max(2.9, 3.6 - wave * 0.08)`.
- **Dodge**: close in and slip between the coins, or stay far and go around all three.

| Distance | Coin radius | Room in the gap | Going around | Coin arrives |
|---|---|---|---|---|
| 200px | 8 | 34px | 0.34s | 0.87s |
| 250px | 20 | 31px | 0.45s | 1.09s |
| 300px | 40 | 12px | 0.58s | 1.30s |
| 340–430px | 56–75 | closed | 0.68s or more | 1.48s or more |

  "Room" is what is left after the full wingspan. Going around is from the middle coin at 310px/s. Beyond about 440px a sliver opens again, because the coins stop growing.
- **Elite**: the same 3 coins start growing at 190px, so the gap closes at about 270px.
- **Ace** (Rival Ace Duel): a second volley 0.9s later, turned by 0.21 rad, so the first gap is not the second. Uses the default Ace profile unless we name one.

**Why three coins and not one**: a single growing coin is sidestepped in about 0.3s at any range, so distance would not matter.

**Ascension 6 trick: Balance Due** (hold still)
- Wind-up 0.9s: two faint beams, 55 degrees either side of the player. They follow until 0.3s before the end, then lock.
- They swing inward for 1.1s and stop 48px either side of where the player was, stay 0.5s, then go out.
- Holding still leaves about 24px on each side. Panicking into a beam costs one hit.
- If the player is closer than 120px, the beams stop as if they were at 120px.

## 4. Squad

- `BOSS_PACKS.boss_vault_king = { kinds: ['vault_munchkin', 'vault_persian', 'vault_korat'], extraLight: -1 }`. One fewer light cat, because the plans call this boss one of the hardest for the pilot. Drop it if the numbers do not need it.
- **Pair to watch**: Korat with Persian. One pulls you in, the other fences you off. If it plays unfairly, Persians do not start a ladder while a Korat is winding up.
- **Strays**: none of the three joins other acts at first.
- Threat tags: Munchkin `pack_front`; Persian `armored`, `bullet_hell`; Korat `snipers`.

## 5. Boss tie-in (second change, after the pack is measured)

No extra bullets, only new behaviour for existing ones:
- **Phase 2 on, Treasury Dial**: 4 of the gold coins stop 300px out, hang for 0.8s and return to him.
- **Phase 3, opening volley**: the middle bar grows from 8 to 30.

## 6. Building it

**New bullet movements** in `world/enemyBullets.ts`, moved in `engine/hazardsSystem.ts`:

| Movement | Does | Limit in the air |
|---|---|---|
| `recall` | Fly, brake, hang, home in on its owner | 15 |
| `ladder` | Straight, drops coins by distance | 4 |
| `swell` | Straight, radius grows by distance | 9 |

- `recall` needs a new `ownerId` on `EnemyBullet`; today only `ownerKind` is stored.
- **Limits apply to whole volleys.** If a volley does not fit, all of it flies straight. Mixed volleys would lie to the player. Today's limits are checked per bullet, so the cat checks before it fires.
- All three block the ricochet bounty and reset in the pool like the existing movements. In fights with `bulletsReturn`, `recall` flies straight.
- `swell` must be drawn at `radius / base radius`; bullet stamps have a fixed size today.

**Files**
- New: `enemies/treasuryCats.ts`, `tricks/treasuryTricks.ts`.
- Register: `world/enemyTypes.ts`, `enemyRegistry.ts`, `enemies/scaling.ts` (light and heavy sets, drop rates), `enemies/enemyMeta.ts`, `runMap/nodeEncounters.ts`, `biomes.ts` (the Treasury still lists magma cats), `tricks/tricks.ts`, `engine/aceMiniboss.ts`, `unitAnimations.ts`, `sprites.ts`.
- Pilot: `scripts/lib/simPilot.ts` for the three movements, `scripts/lib/trickThreats.ts` for the three tricks. Without these the simulations are worthless.
- Art: three painted cats. Placeholders are fine until the attacks feel right.
- Docs: rule 4 in `docs/ENEMY_RULES.md`, and a decision record.
- Saves: no migration. The pack is looked up from the boss when a fight starts.

**Order**
1. Movements, with tests and pilot readers.
2. Three cats with placeholder art, then hand-play Korat with Persian.
3. Squad numbers against the magma cats.
4. Tricks and the Ace.
5. Art.
6. Boss tie-in, as its own change.

## 7. Done when

- Tests cover: recall ends at the cat, coins fall when it dies, whole-volley fallback, no drop near the player, growth by distance, and each trick's safe spot.
- `run-sim`: hull lost and clear time in Vault King acts are within 15% of the same fights with magma cats, at Ascension 0 and 3.
- No single attack causes more than half of the pack's damage to the pilot.
- Never more than 60 enemy bullets in the air in a pack skirmish.
- By hand: a new player can say what each cat does after two fights.

## 8. Open questions

- Is a coin of radius 75 too much on screen with two Korats? If so, cap it at 60 and narrow the fan.
- Should Elite Munchkins keep two recall groups, or is one easier to read?
- Does the Korat need a name for the Rival Ace Duel?
