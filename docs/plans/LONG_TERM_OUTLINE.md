# Long-Term Outline: Progression, Story, Challenges

**Detailed designs**: [Progression](long-term/PROGRESSION.md) · [Story](long-term/STORY.md) · [Challenges](long-term/CHALLENGES.md) · [Scorecard](long-term/SCORECARD.md). Where they differ from this outline, they are newer.

**Status: workshop draft, 2026-12-25. Only items marked "Chosen" or "settled" are decided.** Names, prices and counts are placeholders. Each milestone gets its own design doc before any code is written.

## 1. Where the game is today

| Area | Today | Why it matters |
| --- | --- | --- |
| Unlocks | 7 of 39 modules unlock after 2 bosses, the Moth after the first win, then Ascension 1–5. All 34 relics, 9 bosses and 3 pilots are there from run one. | One good run unlocks nearly everything. |
| Permanent power | None. [ADR-004](../../DECISIONS.md) and [META_RULES](../META_RULES.md) forbid it. | Permanent upgrades need that rule changed on purpose. |
| Bosses | Each act picks 1 of 3 at random from the first run. | A new player learns 9 bosses at once, and the story cannot rely on any order. |
| Story | The scripts were written for an older, longer campaign that went down through fixed realms. | A run now ends at Nyx, the Maw or Solarius by chance, so Buster's trail has no order and no ending. |
| Other pilots | One intro and one defeat line per boss. | They have voices but no reason to be flying. |
| Unused content | About a dozen regular enemy types and a ricochet rule for enemy bullets are in the code, but ordinary waves never use them. | Cheap material for unlocks and challenges. They need checking against current balance first. |
| Balance testing | `run-sim` flies one automated pilot, not matched to real players. It won 17 of 30 runs at Ascension 0 and 13 of 30 at Ascension 3. | There is no "casual" or "good" player to tune against yet. |

## 2. The idea that joins all three

**Buster's Chart.** Between runs, the player rebuilds Uncle Buster's torn chart at the Winghound Post, page by page.

- Runs and challenges earn one permanent currency (working name: **Postmarks**).
- Postmarks restore **pages**. A page always adds something for the player, and some pages also add something to the sky: a boss, an enemy type, a Sky Event.
- Each page is also a piece of the story.
- Some pages cannot be bought. They are sealed until a matching challenge is flown.

So progression is the spending, story is what a page says, and challenges are how certain pages open. No pillar needs its own separate menu, currency or reward track.

## 3. Progression

### Rules to agree on
1. The first run is winnable with nothing unlocked.
2. A losing run still pays Postmarks.
3. A page that adds a threat says so before it is bought, and always comes with a reward.
4. Only one new boss is being introduced at a time.
5. Old saves are reset. Nothing carries over.

### What pages can unlock

| Kind | Examples |
| --- | --- |
| Modules and relics, in themed sets | Frost, Acid, Bounce, Lightning, Mines and zones |
| Pilots | Bruiser, Pippa, Mottle, later a fifth |
| Bosses and enemies | Arachne in Act 1, cavern enemies as a second Act 1 squad |
| Run options | A draft reroll, choosing the starting relic, a third Wing Reserve slot |
| Permanent strength | A small set, capped by Ascension rank (below) |

### Boss introduction
- **First runs**: Baron von Whiskers, Ignis, Nyx, always in that order. The Baron and Nyx carry the story. Ignis cost the automated pilot the least hull of the Act 2 bosses.
- **A new boss page** makes that boss the guaranteed one for its act until the player beats it once. After that, the act rotates among every boss unlocked there.
- **Suggested order**: Arachne, Purr-dition, Rook, Vault King, the Maw, Solarius. The Vault King and the Maw come late because they are the hardest for the automated pilot.

### Smaller starting pool
Start with roughly 18–20 modules and 12–14 relics, and only Barnaby. The set must still offer 3 or 4 different builds, and must pass the existing dead-draft check (under 5%).

### Permanent strength: capped by Ascension

**Chosen 2026-12-25.** The first Act 2 boss kill opens tier 1, so players who have not won yet still get some help. After that, winning at Ascension 1 to 4 opens one tier each. Postmarks buy what is in them. The upgrades and numbers below are a first draft.

**Rules**
- No permanent damage, fire rate or crit. Strength means surviving and choosing better; damage stays something each run earns.
- The full set is worth about 30 hull over a run. The automated pilot loses about 140 hull over a full run at Ascension 0, so that is roughly 20%.
- Upgrades apply to every pilot, can be switched off, and are always off in challenges.
- Ascension 0 is tuned for a player with none of them.

| Tier | Opens after | Upgrades | Worth per run |
| --- | --- | --- | --- |
| 1 | First Act 2 boss kill | **Spare Plating**: +5 max hull. **Second Look**: one draft reroll per run. | 5 hull |
| 2 | Winning at Ascension 1 | **Post Crew**: recover 5% more hull after the Act 1 and 2 bosses. **Mail Float**: start with 25 Scrip. | about 10 hull |
| 3 | Winning at Ascension 2 | **Spare Plating II**: +5 max hull. **Bigger Mailbag**: a third Wing Reserve slot. | 5 hull |
| 4 | Winning at Ascension 3 | **Third Look**: a second reroll. **Known Route**: pick the boss of one act from those unlocked there. | Choice only |
| 5 | Winning at Ascension 4 | **Safe Return**: once per run, a killing blow leaves you at 10 hull. | 10 hull |

Winning at Ascension 0 opens rank 1 and unrolls the full chart. Winning at Ascension 5 opens story and cosmetics. Neither opens strength. The story ending itself never needs Ascension.

### Tougher ranks

Today's ranks are mostly bigger numbers: extra elite and boss hull, +2 then +4 damage, less healing and higher prices. Two promised effects, "sharper squad formations" at rank 1 and "faster phase transitions" at rank 3, do not appear to exist in the code.

In the story, each rank is the music slipping further. Ranks add up: rank 3 includes ranks 1 and 2.

| Rank | Name | What changes | Work |
| --- | --- | --- | --- |
| 1 | Restless Sky | One enemy type from another region joins each act's squads | Small: uses enemies already in the code |
| 2 | Loose Parts | Elites carry a stray relic power, such as a shield or a burst on death. Boss recovery drops from 40% to 25%. | Medium |
| 3 | Bad Weather | One skirmish per act has crosswind, flak or bouncing bullets. +2 enemy damage. | Medium |
| 4 | Short Supply | Bazaar prices +15%, and one less Field Hangar per act where the map has a spare. As built, enemies also have 12% more hull: supply alone cost no wins | Small |
| 5 | The Music Stops | Every boss gains one new final-phase attack. +4 enemy damage in total. | Large: nine bosses |
| 6 | New Tricks | Every cat below a boss has learned one more attack, each with a different dodge. | Large: 19 attacks |

**Target**: with the upgrades a player should own by then, each rank lowers the win rate by about 5–8 points. If a rank does not get harder for a fully upgraded save, the rank is wrong, not the upgrade.

### Pace to aim for

**Chosen 2026-12-25:** a casual player first wins around run 2–4, and most unlocks come after that.

- This needs a casual win rate of about 25–35% per run at Ascension 0 with nothing unlocked. At 30%, about two in three casual players have won by run 3 and three in four by run 4.
- The first win is the end of the introduction. The full chart, challenges and Ascension open then.
- Before the first win, nothing on offer adds a threat.
- After it, new bosses and enemies make Ascension 0 more varied, not much harder. Ascension is where difficulty climbs.
- Something new after almost every run for the first 10, then about every second run. The detailed design's pacing model puts the ending near run 31 for casual players and run 22 for good ones, if they stay at Ascension 0 for the story.

**A typical casual player's first ten runs** (a sketch, not a script)

| Run | What happens | What opens |
| --- | --- | --- |
| 1 | Beats the Baron, falls in Act 2 | The Post, with a few cheap pages |
| 2 | Beats Ignis, falls to Nyx | Strength tier 1, one small module set, The Sorting Room |
| 3 | **First win.** Nyx: "Ask him why he never came home." | Full chart, Ascension 1, Bruiser's page, Return to Sender |
| 4 | Restores Bruiser's page and flies him | Escort Duty |
| 5 | Restores the Arachne page and meets her in Act 1 | – |
| 6 | Beats Arachne. Buster was carrying things down. | Sheet 3, Express Delivery, boss rotation in Act 1 |
| 7 | Flies Return to Sender | Bounce set |
| 8 | Flies Express Delivery | Pippa and the Lightning set |
| 9 | Restores the Purrdition or Vault King page | A relic |
| 10 | Tries Ascension 1 | Strength tier 2 on a win |

## 4. Story

### The spine: the sleeping machine

**Chosen 2026-12-25:** the machine, with some Buster and Nyx rivalry, and Buster as its secret keeper. Nyx is half right: she wants to free Buster but misjudges the danger. The other details below are proposals.

**The machine is a giant music box (working name: the Lullaby).** It plays the deep sky to sleep. Relics are its parts, scattered over the years and kept by cats who mostly do not know what they own. This fits what is already in the game: Solarius has a choir and says Buster's relay "still sings", Purrdition keeps bells, Ignis has bellows and Arachne has strings.

**Buster is the Keeper.** Someone has to stay below and wind it, for life, and tell nobody. Buster took over twelve years ago and let everyone think he was lost. The compass he left Barnaby is really the winding key, which is why it always points down.

**Nyx was his partner and his first choice as the next Keeper.** She refused when she learned the cost. She is taking the machine apart to end the job for good and get Buster out. She is right that it is cruel, and wrong about what happens when the music stops. Her air-race grudge with Barnaby stays as the joke on the surface; underneath, she saw the compass tick at the 1928 Derby and knew Buster had said yes.

What "half right" asks of the writing:
- She never lies to Barnaby. She leaves things out, and he does not ask the right question until late.
- Buster shares the blame. He hid the cost from Barnaby and the danger from Nyx, so each acts on half the truth.
- She fights to turn Barnaby back, not to kill him, and her lines soften as the chart fills in.
- She sees her mistake at the first Maw kill, when what the music holds down first stirs. From then on she is a rival with the same goal.

**Barnaby makes it worse without knowing.** Every relic he carries off is a part missing from the machine. That is why new bosses and enemies wake up as the player unlocks things. When a run is lost, the machine pulls its parts back, which is why relics never carry over.

### When the player learns it

| Step | Trigger | What the player learns |
| --- | --- | --- |
| 1 | First runs | Buster is missing and Nyx is digging up relics. She looks like the villain. |
| 2 | First win | Nyx: "Ask him why he never came home." She knows more than she says. |
| 3 | First Arachne kill | Buster was not lost. He was carrying relics *down*, not up. |
| 4 | Middle of the chart | Relics are machine parts, and our own flights are waking things. Odile has known part of this all along. |
| 5 | First Maw kill | What the music is holding down. Nyx sees her mistake. |
| 6 | First Solarius kill | Buster is the Keeper, and the compass is the key. He left it with Barnaby and never said why. |
| 7 | Buster's Last Flight, open after Solarius | Reaching Buster, and the ending. |

### The ending
Buster is alive but worn out. The obvious choices are both bad: Barnaby takes his place alone, or Nyx stops the music. The true ending is a third way: **the Post takes over the job as a mail route**, with every pilot taking a turn, Nyx included. Buster goes home. It also gives players a reason to keep flying after the ending, because the watch never stops.

### How the story reaches the player
- **Run by run**: a lost pilot is towed home by the Post, and the machine pulls back the relics they carried. That explains why each run starts fresh.
- **On the first kill of each boss**: one story step, always in story order. A step waits if an earlier one has not played yet.
- **On chart pages**: 2–4 lines in Buster's hand.
- **At the Post**: Odile Fairweather, already in the code but barely used, runs the desk and reacts to the last run.
- **In flight**: short lines only. Nobody reads a plot while dodging.

### Every pilot needs a stake

| Pilot | Possible link to Buster | Unlocked by |
| --- | --- | --- |
| Barnaby | His nephew, owner of the compass | Start |
| Sgt. Bruiser | Led the escort the day Buster vanished, and blames himself | A page, at the first win or after 4 runs |
| Pippa Spark | Repaired the compass once and knows it is not a compass | A speed challenge |
| Dr. Mottle | Tested relic brass for Nyx, heard it hum, and quit | The acid challenge |

Each pilot gets a short arc of 3–5 beats and sees the same events differently. Bosses should also want something specific, such as the Baron being paid not to look down.

## 5. Challenges

**Format**: a page from a pilot's flight log. Fixed pilot, barrel, bosses, enemy waves and one twist. Because everything is fixed, each can be tuned on its own, and permanent upgrades are switched off inside it.

**Length**: about 4–5 minutes. One act or a short boss chain, not a full run.

| Challenge | Twist | Opens | Level |
| --- | --- | --- | --- |
| The Sorting Room | Too many modules, in the wrong order | A relic | Easy |
| Return to Sender | Enemy bullets bounce once off the edges | Bounce set | Medium |
| Escort Duty | Bruiser guards a moving mail barge | Repair relics | Easy |
| Express Delivery | Less hull, triple the rolls, and a clock | Pippa, Lightning set | Easy |
| Dead Stick | Guns only fire after a roll | Two roll relics | Easy |
| Keeping Time | The whole sky fires on one beat | Burst Clock | Easy |
| Cold Front | Everything is faster until chilled | Frost set | Medium |
| Bad Chemistry | Heavy plate that only acid melts | Mottle, Acid set | Medium |
| Empty Chamber | Six empty slots, and most offers are a bad idea | Hairpin Capacitor | Medium |
| Buster's Last Flight | The storm closes in, and there is no boss | The ending | Medium |
| Calloway's Ante | Bet your hull on three duels | Marked Card | Hard |
| The Long Watch | Five bosses and a spring running down | A title | Hard |

### Difficulty targets (win rate per attempt)

| Level | Casual | Good | Share of challenges |
| --- | --- | --- | --- |
| Easy | 60–75% | 85%+ | about 40% |
| Medium | 30–45% | 55–70% | about 45% |
| Hard | 5–10% | 20–25% | about 15% |

The Hard row is yours. The other two are suggestions. **Hard challenges should not lock pilots, core module sets or the ending**, only extras.

## 6. How the pillars affect each other

| When working on | Always check |
| --- | --- |
| Progression | Does the page have a story reason? Does any challenge rely on something still locked? |
| Story | Does each beat have a guaranteed trigger, given that bosses rotate? Does it work for all pilots? |
| Challenges | Does the reward match the theme? Is it fair for someone with nothing else unlocked? |
| Balance | Tune with everything unlocked. Only sanity-check a fresh save; early runs may be easier. |

## 7. Milestones

Each one goes: workshop, design doc, your approval, build, playtest, revise.

| # | Milestone | Delivers | Done when |
| --- | --- | --- | --- |
| 0 | **Direction** | Answers to the questions below, recorded as a decision | Spine, power model and challenge format are agreed |
| 1 | **Measuring players** | Casual and good automated pilots, checked against real play logs | Both land near real results on the current game |
| 2 | **Story bible** | `story.md` rewritten for the 3-act game: plot order, pilot arcs, boss motives, what each page says | Every planned boss and pilot unlock has a story reason |
| 3 | **First ten runs** | Post screen, Postmarks, the first 10–12 pages, fixed first bosses, Arachne and Rook as the first new bosses, smaller pool, save reset | Casual players win 25–35% of runs with nothing unlocked, and unlock something almost every run |
| 4 | **First three challenges** | Challenge mode with one easy, one medium and one hard, starting with Return to Sender | All three hit their targets |
| 5 | **Pilots** | All pilots as unlocks, with arcs and their challenges, plus Purrdition's page, which Mottle's needs | Each pilot's arc can be played from start to finish |
| 6 | **Strength and Ascension** | Permanent tiers and reworked Ascension ranks | Difficulty rises at every rank, even fully upgraded |
| 7 | **Full chart** | Remaining pages, bosses, challenges and the ending | The whole arc can be finished |

- Milestones 1 and 2 do not depend on each other and can run side by side.
- Milestone 3 is the real test of the idea. If restoring pages is not fun with 10 of them, stop and rethink before building 40.
- Permanent strength comes late on purpose: tuning it before the pool and bosses settle would mean doing it twice.

## 8. Questions to settle in Milestone 0

1. **Story spine**: *settled, see section 4.* Nyx is half right.
2. **Permanent strength**: *settled, see section 3.* Capped by Ascension rank, with the first tier opening on the first Act 2 boss kill.
3. **New bosses**: *accepted 2026-12-25:* the player chooses when, by restoring a page.
4. **Challenge length**: *accepted 2026-12-25:* short flights.
5. **Starting pilots**: *accepted 2026-12-25:* only Barnaby.
6. **First win**: *settled, around run 2–4 for a casual player, see section 3.*
7. **Ending**: *accepted 2026-12-25:* Buster is alive, comes home, and the Post shares the watch.
