# Challenges: The Flight Logs

**Changed 2026-12-26** (`docs/decisions/0028`): three stages instead of five fights, a lost stage is flown again by itself, and sets and pilots are bought instead of won. Where this plan says otherwise, `docs/CHALLENGE_RULES.md` wins. This also replaces the decision to keep C10 at five fights.

Design draft. Codes match [PROGRESSION.md](PROGRESSION.md); story beats are in [STORY.md](STORY.md).

**Built:** all twelve. Tuning changed several numbers below (clocks, gold goals, boss hull and speed). The final numbers and rules are in `docs/CHALLENGE_RULES.md` and win over this plan.

## 1. What a challenge is

A page from somebody's flight log. You fly that flight as they flew it: fixed pilot, plane, barrel, enemies and one twist. **About 4–5 minutes, one sitting.**

**Shared rules**
- **Starter relics are off** unless the log lists a relic.
- Nothing from the chart helps: strength upgrades, unlocked pools and Ascension are off. Everyone flies the same flight.
- Enemy waves, positions and order are the same every attempt, so learning pays off.
- Hull carries between fights. Each log says where repairs happen. Breaks between fights are about 6 seconds, and clocks stop during them.
- Starting again takes one press and no loading screens.
- All fights use Act 1 enemy hull and damage unless the log says otherwise.
- Pilots can be flown here before they are unlocked. That is the sales pitch.

**Second-class delivery**: after 5 failed attempts at an Easy or Medium log, the player may turn on +40 hull. The page still opens. Only the **gold stamp** needs a clean clear. Hard logs do not have it.

**Stamps**: *Delivered* (cleared), *Gold* (cleared to a stated extra goal). Gold gives 3 Postmarks and a livery stripe, never power.

## 2. The list

| Log | Level | Pilot | Twist in one line | Opens | Available after |
| --- | --- | --- | --- | --- | --- |
| C10 The Sorting Room | Easy | Barnaby | Too many modules, in the wrong order | `palindrome_feed` | 2 runs |
| C1 Return to Sender | Medium | Barnaby | Enemy bullets bounce once off the edges | Bounce set | First win |
| C5 Escort Duty | Easy | Bruiser | Stay with the mail barge | `rivet_patch_kit`, `ace_mechanic` | Bruiser (P08) |
| C2 Express Delivery | Easy | Pippa | Less hull, triple the rolls, and a clock | Pippa, Lightning set | Arachne beaten |
| C9 Dead Stick | Easy | Barnaby | Guns only work just after a roll | `slipstream_spark`, `spring_loaded_breech` | C2 |
| C11 Keeping Time | Easy (to be proven) | Barnaby | All enemies fire on the beat | `burst_clock` | Purrdition beaten |
| C4 Cold Front | Medium | Barnaby | Everything is too fast until you chill it | Frost set, `cryo_prism` | Purrdition beaten |
| C3 Bad Chemistry | Medium | Mottle | Armour that only acid can open | Mottle, Acid set, `acid_reservoir` | Purrdition beaten |
| C6 Empty Chamber | Medium | Bruiser | Six empty slots, and most offers are a bad idea | `hairpin_capacitor` | Vault King beaten |
| C8 Buster's Last Flight | Medium | Buster | The storm chases you down | The ending | S9 has played |
| C7 Calloway's Ante | Hard | Barnaby | Rook three times, and you bet your hull | Marked Card | S5 has played |
| C12 The Long Watch | Hard | Your choice | Five bosses, and the clock never stops | Watch livery | Ending seen |

5 Easy, 5 Medium, 2 Hard. No pilot, module set or main story beat is behind a Hard log. C7 tells one side story early, and the ending repeats it for anyone who skips the log.

### Win rate per attempt

| Level | Casual | Good |
| --- | --- | --- |
| Easy | 60–75% | 85%+ |
| Medium | 30–45% | 55–70% |
| Hard | 5–10% | 20–25% |

At 35%, a casual player clears a Medium log within 3 tries about 73% of the time.

## 3. The logs in detail

### Fight sizes used below
Built from the waves the game already has. Counts are light / heavy / sniper. Times are the automated pilot's average in Act 1; people will be a little slower.

| Name | Waves | Time |
| --- | --- | --- |
| **Short** | 3/1/0, then 3/0/2 | about 25 s |
| **Standard** | 3/1/0, 3/0/2, 2/2/1 (today's skirmish) | about 40 s |
| **Elite** | 3 lights and an elite heavy, 2/0/2 and an elite sniper, 2/0/1 and a miniboss (today's Ace fight) | about 42 s |
| **Boss** | One boss | 40–55 s, see below |

| Log | Fights | Expected flight |
| --- | --- | --- |
| C10 | Standard ×4, Elite, plus sorting time | 5 min |
| C1 | Short, Standard ×2, Elite, Boss | 4 min |
| C5 | Standard ×4, Elite | 4 min |
| C2 | Standard ×4, Elite, against the clock | 4 min |
| C9 | Short, Standard ×3, Elite | 4 min |
| C11 | Standard ×4, Elite | 4 min |
| C4 | Short, Standard ×3, Boss | 4 min |
| C3 | Short, Standard ×3, Boss (slow, acid needs time) | 5 min |
| C6 | Standard ×3, Elite, Boss, plus choices | 5 min |
| C8 | Standard ×4, then 45 s of wind | 5 min |
| C7 | Boss ×3, plus bets | 3–4 min |
| C12 | Boss ×5, about 38 s each | 4 min |

**Hull is an output, not an input, for bosses and ordinary enemies.** The barrels here differ by up to three times in the game's own damage estimate (111 for Pippa's, 276 for Barnaby's in C12), so one share of hull cannot fit all. Each log states how long its fights should last, and hull is set from test flights to match. C1 and C2 need lighter enemies than usual, since their barrels are the weakest here (74 and 82 on paper). For scale: in normal runs the automated pilot takes 27–54 seconds over a full 3,500-hull Act 1 boss.

All numbers are first guesses to be retuned from test flights. The ones that depend on barrel maths (C6, C9, C12) were checked with the game's own barrel calculator.

### C10: The Sorting Room
**Decided 2026-12-26:** the short version in the game is the finished one. A longer Sorting Room will not be built.
- **Log**: Odile's, from the Post's training book.
- **Plane**: Terrier, 100 hull, six slots.
- **Barrel**: a tray of eight modules, more than fit: `twin_barrel`, `rivet_bolt`, `on_hit_trigger`, `heavy_brass`, `flak_canister`, `rapid_breech`, `clockwork_mine`, `on_shatter_trigger`. The last one needs frozen enemies and nothing here freezes, so it is a dud on purpose.
- **Twist**: arrange the barrel before every fight, and the rule changes each time. *1*: no rule. *2*: slot 1 is jammed, so choose five. *3*: it fires right to left. *4*: slots 3 and 4 are welded together and must hold a gun and something that helps it. *Elite*: your free choice.
- **Repair**: 40 after fight 2, 30 after fight 4.
- **Teaches**: a modifier only helps the next gun, and a trigger needs a gun on both sides. A preview shows what will fire, as in the normal barrel screen.
- **Gold**: every usable slot filled, and every module in it working, in all five fights.
- **Odile**: "Every hand here started in the sorting room. Things go wrong when they go in the wrong order." / *cleared*: "You'll do. Backwards, too."

### C1: Return to Sender
- **Log**: a letter in the Post's returns tray. Nobody has ever signed for it, and the postmarks are too smudged to read.
- **Plane**: Terrier, 110 hull.
- **Barrel**: `ricochet_fins`, `sawtooth_disc`, `on_bounce_trigger`, `rivet_bolt`.
- **Twist**: every enemy bullet bounces **once** off the edge, losing 25% speed and turning pale. Your shots bounce too, so the edges are your best weapon and your worst place to stand.
- **Boss**: the Baron, 50 seconds, firing a quarter fewer shells.
- **Repair**: 30 after the second and third fights.
- **Fairness**: at most 60 enemy bullets at once, bounced ones included. A bullet must travel for 0.4 seconds before it can bounce, and bounces go where the angle says, never toward the player.
- **Gold**: finish the Baron with a bounced shot.
- **Odile**: "This one has been out and back more times than I have. Always the same wind." / *cleared*: the wind drops and the envelope stays put, still sealed. It is addressed to Nyx. **Barnaby**: "That's Buster's hand." **Odile**: "Then it isn't ours to open."
- **Tie**: the first hint that Buster and Nyx were more than rivals. The letter stays sealed. Odile offers it to Nyx in S8, she says "Not yet", and she opens it in the ending. If this log is cleared later than that, [STORY.md](STORY.md) section 6 has the other versions.

### C5: Escort Duty
- **Log**: Bruiser's, the night Buster vanished.
- **Plane**: Broadhead, 120 hull, heavy roll.
- **Barrel**: `heavy_brass`, `flak_canister`, `on_hit_trigger`, `brass_nova`.
- **Twist**: a mail barge crosses the sky. Inside its ring you regain 2 hull a second, up to 25 per fight. Enemies that reach the barge attack it instead of you. Lose it and the flight is over.
- **Barge**: 400 hull for the whole flight. Waves come from one side in fight 1, two sides in 2 and 3, and all sides after that.
- **Repair**: only the ring.
- **Uses**: the Hold the Line beacon, made to move.
- **Gold**: barge above 250 hull at the end.
- **Bruiser**: "Stay on the barge. Whatever you see out there, stay on the barge." / *cleared*: "That's the whole job. I only got it wrong the once."

### C2: Express Delivery
- **Log**: Pippa's first solo, 1929, timed by Odile out of Buster's handbook.
- **Plane**: Swift, 60 hull, three rolls that refill in 0.6 seconds each. Relic: `slipstream_coil`.
- **Barrel**: `deadeye_lens`, `arc_spark`, `on_crit_trigger`, `ball_lightning`.
- **Setting the clock**: from flights with *this* barrel, which is weaker on paper than Barnaby's starting guns (82 against 124, before chain hits). Take the casual pilot's middle clear time and subtract 30 seconds. 3:20 is a placeholder.
- **Twist**: the clock starts at **3:20**. The automated pilot needs about that; a person around 15% slower runs roughly 30 seconds over. Every bullet you roll through gives a second back, up to 15 a fight, so ordinary play with a few good rolls makes it. At zero the flight does not end; you lose 2 hull a second until a roll puts time back.
- **Repair**: 15 after each fight.
- **Gold**: 30 seconds left at the end.
- **Odile**, reading from the handbook: "'Careful is not slow. Careful is knowing which corner you can cut.' Off you go, dear." / **Pippa** *cleared*: "Best time in the book, and she wrote 'adequate'. I had it framed."

### C9: Dead Stick
- **Log**: Barnaby's own. The day the Bramble-Wing's engine quit, the winter after Buster left.
- **Plane**: Terrier, 120 hull. One roll every **2.8 seconds**. Relic: `spring_loaded_breech`, tuned up here so each critical hit takes 0.3 seconds off the wait.
- **Barrel**: `deadeye_lens`, `rivet_bolt`, `on_kill_trigger`, `brass_nova`.
- **Twist**: the engine coughs awake only when you roll. After a roll your guns fire for **1.6 seconds** at 1.6× rate, then stop. That leaves 1.2 seconds of silence. This barrel lands about 2–3 critical hits per burst if you aim well, which cuts the silence to about a fifth of the time. Hit half as often and it is over a third. The propeller shows how long is left.
- **Repair**: 25 after fights 2 and 4.
- **Teaches**: rolling as rhythm. You have to choose between saving a roll for danger and spending it to shoot.
- **Gold**: silent for less than 27% of the time enemies are alive.
- **Barnaby**: "He always fixed this part. I kept thinking he'd walk in and take the wrench off me." / *cleared*: "Got it running."

### C11: Keeping Time
- **Log**: a conductor's score, found inside Purrdition's crown.
- **Plane**: Terrier, 100 hull.
- **Barrel**: `burst_clock`, `rivet_bolt`, `on_hit_trigger`, `flak_canister`.
- **Twist**: the whole sky fires together, once every 1.6 seconds, with a soft bell 0.4 seconds before. Between beats it is quiet. In the last two fights the beat is 1.3 seconds.
- **Shots land on the beat too.** Each shot's speed is set so that it arrives exactly one beat later, within sensible limits (120–400 px/s). Two aim at where you are and two at where you are heading, so drifting in a circle does not dodge them. So the bell means *they fire* and *the last volley arrives*, and a roll on the bell goes through it.
- **Enemies**: sanctum squads at Act 1 strength. The usual limit of two enemies firing at once is lifted here and replaced: up to **four** enemies fire **one plain shot** each per beat, never a spread, and at most six are alive at a time. So a beat is never more than four bullets, plus one seal on the ground from a warlock.
- **Repair**: 25 after fights 2 and 4.
- **Access**: the beat is also a ring closing around the plane, so it works without sound.
- **Gold**: roll through 25 bullets.
- **Purrdition**: "At last. An audience that can count." / *cleared*: **Barnaby**: "I know this one. Buster used to hum it over the sink."

### C4: Cold Front
- **Log**: a Post weather balloon, last reading.
- **Plane**: Terrier, 100 hull.
- **Barrel**: `rapid_breech`, `hoarfrost_needle`, `on_shatter_trigger`, `glacial_pincer`.
- **Twist**: a front is coming through. Enemies move and fire 35% faster until they have **four** Chill, then drop to exactly normal. (Chill's usual slow, 8% a stack, is off here; the front replaces it.) A needle gives two, so everyone needs hitting twice, and Chill fades after 5 seconds. A frozen enemy counts as chilled, and thaws **or shatters** with three Chill instead of none, so one more hit holds it. (Normally Shatter clears all Chill, which would speed enemies up as a punishment for playing well.) Light enemies have 140 hull here instead of 75, so they live long enough to freeze. You keep the whole room cold, or it speeds up again. All the player sees is one four-notch frost bar per enemy and one sentence: "Keep the bar full or they speed up."
- **Boss**: Purrdition, 50 seconds. Chill does not slow bosses, so for him the rule changes: each time he is frozen over, his next attack is cancelled. He cannot be frozen again for 6 seconds, so about six are possible.
- **Repair**: 30 after fights 2 and 4.
- **Gold**: cancel four attacks.
- **Odile**: "That balloon was over Elm Street in July." / *cleared*: **Barnaby**: "I've flown in every kind of weather. None of it ever leaned in to look."

### C3: Bad Chemistry
- **Log**: Mottle's last day working for Nyx.
- **Plane**: Moth, 95 hull. Relic: `alchemical_condenser`.
- **Barrel**: `rapid_breech`, `alkahest_catalyst`, `vitriol_ampoule`, `on_hit_trigger`, `blight_wasp`.
- **Twist**: every enemy wears heavy plate that stops 80% of damage until it carries **five** stacks of acid. One full hit, flask and wasp, gives three, so everyone needs hitting twice. If the acid runs out, the plate grows back. A dying enemy passes its acid on by the game's normal rule: one stack fewer, to the three nearest. So a well-timed kill nearly opens the next three. Tag, retreat, let it spread.
- **Boss**: Ignis, 55 seconds, with three plates to melt one after another. A new plate cannot be opened for its first 10 seconds.
- **Repair**: 30 after fights 2 and 4.
- **Gold**: in one fight, let the acid finish every enemy.
- **Mottle**: "The Baroness asked what would dissolve it. I am sorry to say I found out." / *cleared*: "That was the day the sample hummed. I put down the flask and picked up my hat."

### C6: Empty Chamber
- **Log**: Bruiser's, the week after Buster vanished. He threw out everything he did not need.
- **Plane**: Broadhead, 120 hull. Relic: `hairpin_capacitor`, tuned up for this log so each empty slot gives **+60%** fire rate instead of +8%. (The gun starts slower to match, so the empty plane fires at a normal rate.)
- **Barrel**: eight slots: `heavy_brass`, `rail_slug`, six empty.
- **Twist**: before each fight you see the next squad and three modules picked for it. Take **one**, or none. It is bolted in for good, in front of the gun if it is a modifier and behind it if it is another gun, and it costs the speed of that slot **for the rest of the flight**. So each offer helps the next fight and may hurt every one after.

| Before | The squad | Offers, with the change to damage on paper |
| --- | --- | --- |
| Fight 2 | Fast scouts, circling | `homing_vane` −13%, hits what you miss. `chaff_canister` −52%, clears bullets. `ricochet_fins` −4%. |
| Fight 3 | A tight column with heavies in front | `pierce_choke` 0%, goes through the column. `clockwork_mine` −23%, blocks the lane. `voltaic_choke` −9%, jumps between them. |
| Fight 4 | Snipers at long range | `deadeye_lens` +7%. `cryo_choke` −9%, slows them. `incendiary_flare` −29%. |
| Boss | The Vault King, in plate | `armor_shredder` +3%, and more against plate. `homing_vane` −13%. `clockwork_mine` −23%. |

- **The boss offer has its own price**: taking it means giving up the 30 repair after fight 4.
- Fights 2 and 3 swap places, squads and offers together, on every other attempt, so the first two choices cannot be learned by heart.
- The player sees what the module does, the new fire rate, and a "suits this squad" mark on one offer, **not** the damage figure. Those numbers are for tuning.
- **Squads are built around that mark**: the marked offer should be worth 15–20% in its own fight once hits and pierces are counted. Scouts circle fast enough that an unguided slug misses about a third of the time, and the column stands two deep.
- **The question it asks**: is this fight bad enough to pay for? Averaged over the whole flight on paper, the best single pick gives +4%, the best two +4%, the best three +2%, and taking something every time −7% at best. Bad picks cost up to half your damage. Multicasts and `rapid_breech` are never offered, because they always win.
- **Boss**: the Vault King, 50 seconds. He is armoured. **Repair**: 30 after fights 2 and 4.
- **What carries over**: in a normal run the relic gives 8% a slot, which softens empty slots but is not a reason to keep them. The habit to take away is checking what a module does before bolting it on.
- **Gold**: finish with at least 70 hull.
- **Bruiser**: "If it wasn't holding the wings on, it went over the side." / *cleared*: "Funny. Flies better light. Didn't feel better."

### C8: Buster's Last Flight
- **Log**: the last page of the chart.
- **Plane**: the Bramble-Wing as it was in 1920, flown by Buster, on the day he and Nyx found the machine. 100 hull.
- **Barrel**: `heavy_brass`, `rivet_bolt`, `on_expire_trigger`, `brass_nova`.
- **Twist**: the Old Weather follows you down. In each fight a wall of cloud closes the sky from the top, starting at 10 seconds and taking a third of the space by 35. Inside it you lose 4 hull a second. Clearing a wave pushes it back a little. Young Nyx flies with you and shoots what you shoot at, until she does not.
- **Fights**: one Standard from each part of the sky: cloud cats, spider-cats, foundry cats, sanctum squads. Then no enemies, just 45 seconds of wind and falling parts to fly through.
- **Repair**: 25 after fights 2 and 4.
- **There is no boss.** The last thing you do is land.
- **Gold**: catch all nine falling parts.
- **On the radio**: *1* **Nyx**: "Loser buys breakfast." *2* **Buster**: "There's somebody down there. He's waving." *3* **Nyx**: "Buster, how long does he say it takes?" *4* **Buster**: "He says it isn't that sort of job." *Before the wind* **Nyx**: "Then no. And that's you saying no too. Home, Buster. Loser buys." **Buster**: "You go on. I've dropped my scarf." She turns for home, sure of him. You fly the wind alone, back down.
- *Cleared*: dead letter 5, then straight into S10.

### C7: Calloway's Ante
- **Log**: Rook's.
- **Plane**: Terrier, 100 hull.
- **Barrel**: `twin_barrel`, `rivet_bolt`, `on_hit_trigger`, `heavy_brass`, `homing_wasp`, `rapid_breech`, `flak_canister`.
- **Twist**: three duels with Rook, about 45, 50 and 55 seconds each if you bet nothing, fought in the order his hands come up. Before each duel Rook lays his hand face up: **weak, even or strong**, one of each per flight, in random order. Then you put hull on the table: **0, 10, 20 or 30**. Each step adds an attack to his hand, and the steps get steeper. Win, and you get **double your bet** back, so 30 returns 60. Winnings can take you over 100, up to 160. Lose the duel and the flight is over.
- **Tuning target**: a weak hand deals about 0.6 times the damage of an even one, a strong hand 1.4 times. Bets of 10, 20 and 30 raise damage by about 10%, 25% and 50%.
- **Why it is a real choice**: in a simple simulation of 6,000 flights per betting plan, never betting is safest for a strong player, a struggling player gains by betting 20 on the weak hand only (44% against 32%), and betting big on strong hands is always the worst plan. The damage levels in it are guesses.
- **No other repairs.**
- **Gold**: leave the table with 60 hull or more. In the simulation that almost never happens without betting, unless you barely get hit.
- **Rook**: "House rules. Nobody leaves the table early." / *cleared*: "Buster wrote the letter. Striking me off was my idea. Nobody believes a crook, I told him, so make me one." **Barnaby**: "You gave up your number for him." **Rook**: "I put it on the table. I never said I lost it."
- **Tie**: turns S5 around. Rook's grudge was always the bluff.

### C12: The Long Watch
- **Log**: today's. It is your shift.
- **Plane**: any unlocked pilot, 100 hull for all, each with a set barrel and their own starter relic. Barnaby's scarf does not heal here, so everyone gets the same repairs.
- **Twist**: five bosses in a row, about 38 seconds each: Baron, Arachne, Ignis, Purrdition, Nyx. The Lullaby's spring holds **60 seconds** and runs down the whole time. Beating a boss winds it by **35**, never past full. At that pace it reads 57, 54, 51 and 48 after each boss and has 10 seconds left at the end. So you can be 10 seconds slow over the whole flight before it runs out. When it is empty, everything speeds up by 5% every 5 seconds until you wind it again.
- **Repair**: 20 after each boss.
- **Gold**: the spring never runs out.
- **Barrels**: *Barnaby* `twin_barrel`, `rivet_bolt`, `on_hit_trigger`, `heavy_brass`, `flak_canister`. *Bruiser* `heavy_brass`, `flak_canister`, `on_hit_trigger`, `armor_shredder`, `brass_nova`. *Pippa* `deadeye_lens`, `arc_spark`, `on_crit_trigger`, `voltaic_choke`, `rail_slug`. *Mottle* `rapid_breech`, `alkahest_catalyst`, `vitriol_ampoule`, `on_hit_trigger`, `blight_wasp`. Boss hull is set per pilot so that all four clear within 5 points of each other.
- **Nyx**, last: "Shift change. Show me." / *cleared* **Buster**, from Elm Street: "Heard you from the kitchen. In tune and everything."

## 4. What each log teaches, and why its reward fits

| Log | Skill | Where the reward uses it |
| --- | --- | --- |
| C10 | Barrel order | Palindrome Feed fires the barrel backwards |
| C1 | Using the edges | Bounce set |
| C5 | Holding ground | Relics that repair |
| C2 | Rolling through bullets | Pippa's own trick |
| C9 | Rolling on rhythm | One relic makes rolls attack, the other makes critical hits bring rolls back |
| C11 | Reading a volley | Burst Clock fires in volleys |
| C4 | Keeping a status up | Frost set |
| C3 | Patience | Acid set |
| C6 | Saying no | Hairpin Capacitor rewards empty slots |
| C7 | Judging risk | Marked Card gives a choice |
| C8 | Everything, without a boss to blame | The ending |
| C12 | Endurance | A title, nothing more |

## 5. Order of building

1. **First three**: C10 (Easy), C1 (Medium), C7 (Hard). Between them they test rearranging, a sky rule and a boss-only flight. C7 needs S5, which needs only Arachne and Rook, so P20 ships in Milestone 3 beside Arachne's page.
2. **With the pilots**: C2, C3, C5. C3 needs Purrdition, so P13 ships in Milestone 5.
3. **Then**: C9, C11, C4, C6.
4. **With the ending**: C8, C12.

## 6. What the engine needs

| Needed | Used by | Size |
| --- | --- | --- |
| Challenge definition: pilot, barrel, waves, twist, repairs, goal | All | Medium |
| Fixed wave positions from a seed | All | Medium. Spawns use random numbers today. |
| Bounce for all bullets | C1 | Small. The rule exists for heavy shells only and also turns bounces toward the player, which this log should switch off. |
| Moving beacon with its own hull | C5 | Medium |
| Guns tied to rolls | C9 | Small |
| Shared firing beat | C11 | Medium. Each enemy type has its own timer today, and only 2–3 may fire aimed shots at once. This log needs both replaced by its own one-shot rule. |
| Closing sky | C8 | Medium |
| Bet screen, spring timer, module offers, sorting tray rules | C7, C12, C6, C10 | Small each |
| A wingmate who copies your target | C8 | Medium. Can be cut to radio lines only. |
| Speed and armour rules | C2, C3, C4 | Small to medium |

## 7. How each one is tested

1. Fly it with the casual and good test pilots, 200 attempts each, once those pilots exist (Milestone 1). 200 attempts gives a win rate good to about 7 points either way.
2. The test pilot must understand the twist. Where it cannot (C6 offers, C7 bets, C10 sorting), run fixed choices: always the best, always the worst, and random. The spread shows how much the decision matters.
3. Then real players: five people, at least three tries each. The question is "what killed you?" If they cannot answer, the twist is unclear.
4. Retune whenever a base module, boss or enemy used by the log changes. A test should fail when a log leaves its target range.
