# Progression: Buster's Chart

**Built:** the chart, every tier in section 6 and all five ranks. `docs/META_RULES.md` has the final rules and wins over this plan. Dropped: the squad pages P10, P15 and P23; restoring a boss's page now brings that boss's cats, who fill the whole act they lead. Not built: Rehearsals, the dossier, liveries, and the pages Packed Lunch, Standing Order, Deep Salvage, Wider Bench and Long Way Round. The Crew Ledger is a tab, not a side drawer.

**Changed 2026-12-26** (`docs/decisions/0028`): four new bought pages (P30 to P33) hold the Bounce, Lightning, Frost and Acid sets and the pilots Pippa and Mottle, and pages cost about a tenth less. `src/game/meta/chartPages.ts` has the prices. The pacing model below was not run again.

Design draft. Read with [STORY.md](STORY.md) and [CHALLENGES.md](CHALLENGES.md). Codes: **P** = chart page, **C** = challenge, **T** = strength upgrade, **S** = story beat.

## 1. The loop

1. Fly a run. Earn **Postmarks**, win or lose.
2. Land at the **Winghound Post**. Odile reacts, a story beat may play, and the chart is on the desk.
3. Spend Postmarks to restore a page, or fly a challenge to open a sealed one.
4. The page gives something for the next run. Some pages also wake something in the sky.

**What the player is choosing**: more tools, more help, a new pilot, or the next piece of story, which usually means a new boss. In the pacing model a casual player has about 4 pages to choose between over the first ten runs, and usually buys one.

## 2. Earning Postmarks

| Event | Postmarks |
| --- | --- |
| Clear at least one fight | 2 |
| Beat the Act 1 / 2 / 3 boss | 3 / 4 / 5 |
| Clear an Ace Elite | 1 each, up to 3 per run |
| Beat a boss for the first time ever | 5 |
| Win at Ascension 1 or higher | 2 per rank |
| First clear of an Easy / Medium / Hard challenge | 4 / 6 / 10 |

A casual run pays about 10, a win about 17. A run that ends in Act 1 still pays 2–5. Postmarks are separate from Brass Scrip, which stays inside a run.

**In the story**, Postmarks are what the Post's runners are owed for bringing the torn chart pages home. Most pages have a note of Buster's pencilled on the back.

## 3. What is there on day one

**Pilot**: Barnaby. **Bosses**: Baron von Whiskers, then Ignis, then Nyx, always.

**18 modules**, enough for five builds:

| Build | Modules |
| --- | --- |
| Fire | `incendiary_flare`, `thermal_overpressure` |
| Crit | `rail_slug`, `deadeye_lens`, `on_crit_trigger` |
| Spread | `flak_canister`, `tri_fan`, `pierce_choke` |
| Chain | `brass_nova`, `on_hit_trigger`, `on_kill_trigger` |
| Steady guns | `rivet_bolt`, `homing_wasp`, `twin_barrel`, `heavy_brass`, `rapid_breech`, `homing_vane`, `armor_shredder` |

**12 relics**: `aerobatic_reserve`, `gyro_stabilizer`, `windshear_magnet`, `afterburn_trail`, `first_strike_primer`, `brass_metronome`, `split_manifold`, `salvage_rivets`, `brass_bulkhead`, `gilded_plating`, `field_canteen`, `golden_compass`. The 4 starter relics stay with their pilots.

**A pilot's own starting modules are always in that pilot's draft pool**, even if the set is still locked.

### What a bigger pool does
**Modules.** Drafts stay as they are today, with no weighting. A small pool shows duplicates more often (with 4 modules owned, about 55% of drafts from 18 modules against 28% from 39), so early runs upgrade faster and are a bit easier. **Decided 2026-12-25: that is fine**, and new sets may lower the win rate a little as they unlock. Balance is tuned with everything unlocked.

**Relics.** Today any unowned relic can be offered, useful or not. **New rule, matching the one modules already have**: a relic that needs something is only offered when the run has it.

| Relic | Only offered with |
| --- | --- |
| `conductive_coupling`, `static_siphon` | A lightning module |
| `cryo_prism` | A frost module |
| `acid_reservoir` | An acid module |
| `thermal_shock` | Fire, plus lightning or frost |
| `shrapnel_fuse` | A trigger |
| `hairpin_capacitor` | An empty barrel slot |
| `palindrome_feed` | A barrel that keeps at least 90% of its damage when fired backwards. Many do not: Barnaby's starting guns drop from 124 to 68. |

The relic pool still grows from 12 to 30, and that is accepted: relics never need a second copy, so more variety costs nothing as long as each one works.

## 4. The chart

Five sheets. A torn sheet shows only outlines and one line of Buster's writing, so players can see how much is left. **"Wakes"** is always printed on the page before it is bought. **Sealed pages open by their own gate**, even if the rest of their sheet is still torn.

### Sheet 1: Cloudline (after the first run)

| Page | Cost | Needs | Gives | Wakes | Story |
| --- | --- | --- | --- | --- | --- |
| P01 The Dispatch Desk | Free | First run ends | Opens the Post | – | S1 |
| P02 Timed Fuses | 6 | – | `on_expire_trigger`, `clockwork_mine` | – | Note 1 |
| P03 Rainy-Day Tin | 6 | – | Relics `emergency_chute`, `scavengers_habit` | – | Note 2 |
| P04 Paper Storm | 6 | – | `chaff_canister`, relic `barons_signet` | – | Note 3 |
| P08 Escort Papers | 12 | First win, or 4 runs | **Sgt. Bruiser** | – | Bruiser's arc |
| C10 The Sorting Room | Sealed | 2 runs | Relic `palindrome_feed` | – | Odile's test |
| C5 Escort Duty | Sealed | P08 | Relics `rivet_patch_kit`, `ace_mechanic` | – | Bruiser 2 |
| T1a Spare Plating | 8 | Ignis beaten | +5 max hull | – | – |
| T1b Second Look | 8 | Ignis beaten | One draft reroll per run | – | – |

**Players without a win are not left waiting.** After four runs Bruiser and his challenge open anyway, so there is a new pilot, a new flight and four cheap pages to work through before the chart unrolls.

### Sheet 2: Silk Shafts (after the first win)

**Still no win after seven runs?** Odile lays out three pages from this sheet anyway: P09, P28 and C1. The boss and squad pages wait for the win, so nothing here makes the sky harder. The unrolling scene is kept for the win.

| Page | Cost | Needs | Gives | Wakes | Story |
| --- | --- | --- | --- | --- | --- |
| P07 The Weaver's Door | 10 | First win | Relic `shrapnel_fuse` | **Arachne**, Act 1 | Note 4, then S3 when she is beaten |
| P20 Table Stakes | 12 | First win | Relic `warrant_hunter` | **Rook**, Act 1 | Note 7, then S5 |
| P28 Rehearsals | 8 | First win | Refight any boss you have beaten, from the Post, with the last barrel and hull you brought to them. Pays nothing. | – | Odile's card |
| P09 Snares | 14 | First win | `gravity_vortex`, `siren_torpedo` | – | Note 5 |
| P10 Cavern Patrols | 10 | First win | **Fourth card** in these fights | Spider-cat squads, Act 1 | Note 6 |
| C1 Return to Sender | Sealed | First win | `sawtooth_disc`, `ricochet_fins`, `on_bounce_trigger` | – | A sealed envelope for Nyx |
| C2 Express Delivery | Sealed | Arachne beaten | **Pippa Spark**; `arc_spark`, `ball_lightning`, `voltaic_choke` | – | Pippa's arc |

### Sheet 3: Foundry and Sanctum (after Arachne **or** Rook)

| Page | Cost | Needs | Gives | Wakes | Story |
| --- | --- | --- | --- | --- | --- |
| P13 The Heavy Crown | 16 | Sheet open | Napalm Canister, relic `deadeye_hover` | **Purrdition**, Act 2 | Note 8, then S4 |
| P17 Live Wire | 16 | C2 | Relics `conductive_coupling`, `static_siphon`, `thermal_shock` | – | Pippa's notebook |
| P15 Choir Patrols | 14 | Sheet open | **Fourth card** in these fights | Sanctum squads, Act 2 | Note 9 |
| P21 The Audit | 18 | Sheet open | Relic `volatile_primer` | **Vault King**, Act 2 | Note 10, then S6 |
| C9 Dead Stick | Sealed | C2 | Relics `slipstream_spark`, `spring_loaded_breech` | – | Barnaby and the old plane |
| C11 Keeping Time | Sealed | Purrdition beaten | `burst_clock` | – | The tune |
| C4 Cold Front | Sealed | Purrdition beaten | `hoarfrost_needle`, `glacial_pincer`, `cryo_choke`, `on_shatter_trigger`; relic `cryo_prism` | – | First sign of the Old Weather |
| C3 Bad Chemistry | Sealed | Purrdition beaten | **Dr. Mottle**; `vitriol_ampoule`, `blight_wasp`, `alkahest_catalyst`; relic `acid_reservoir` | – | Mottle's arc |

### Sheet 4: The Deep (after Arachne and Purrdition, plus Rook or the Vault King)

| Page | Cost | Needs | Gives | Wakes | Story |
| --- | --- | --- | --- | --- | --- |
| P22 The Hum | 20 | Sheet open | `prism_beam`, `ring_volley` | – | **S7, the big reveal**, dead letters 1 and 2 |
| P25 Packed Lunch | 14 | Sheet open, 2 pilots | Before a run, swap your pilot's starter relic for that of any pilot you have unlocked, except Barnaby's scarf. The card says it is for the other pilots: Barnaby is better off keeping his | – | Odile's card |
| P26 Standing Order | 18 | Sheet open, 3 sets unlocked | Before a run, ban one set from your drafts and relic offers: Fire, Lightning, Bounce, Frost, Acid, or Mines and zones | – | Odile's card |
| P23 Old Lamps | 20 | Sheet open | **Fourth card** in these fights | Void squads, Act 3 | Note 11 |
| P24 The Throat | 26 | S7 has played | **Deep Salvage**: every Act 3 Bazaar sells one upgraded module at 1.5 times the normal price | **The Maw**, Act 3 | Dead letter 3, then S8 |
| C6 Empty Chamber | Sealed | Vault King beaten | Relic `hairpin_capacitor` | – | A plane with nothing in it |
| C7 Calloway's Ante | Sealed, Hard | S5 has played | New relic **Marked Card**: elites offer two relics, pick one | – | Rook's truth |

### Sheet 5: The Crown (after the Maw)

| Page | Cost | Needs | Gives | Wakes | Story |
| --- | --- | --- | --- | --- | --- |
| P27 The Highest Bell | 28 | Maw beaten | **Wider Bench**: 4 retrofit cards instead of 3 | **Solarius**, Act 3 | Dead letter 4, then S9 |
| P29 The Long Way Round | 20 | Maw beaten | An optional extra Ace Elite stop in Act 3, and with it one more relic. The map rule against two Elites in a row still holds. | – | Odile's card |
| C8 Buster's Last Flight | Sealed, Medium | S9 has played | The last page | – | Dead letter 5, **S10, S11, the ending** |
| C12 The Long Watch | Sealed, Hard | Ending seen | Watch livery and title | – | The first shift |

**Left-over Postmarks** buy plane liveries (6 each, four per pilot) and frames for the Post wall. No strength. A player who never climbs Ascension will finish with more Postmarks than pages, which is fine: gates set the pace, and nobody should have to grind for the last page.

### There is always a choice
| When | Open to buy, apart from boss pages | Boss pages | Challenges |
| --- | --- | --- | --- |
| First win | P09, P10, P28, anything left on Sheet 1 | Arachne **or** Rook | C1, C5, C10 |
| Arachne or Rook beaten | P15, P17 after C2 | The other Act 1 boss, Purrdition **or** the Vault King | C2 after Arachne, C9 after C2 |
| Sheet 4 opens | P22, P23, P25, P26 | The Maw after S7, and whichever of Rook and the Vault King is left | C3, C4, C11; C6 after the Vault King; C7 after S5 |
| Maw beaten | P29, leftovers | Solarius | leftovers |

**No wrong first pick.** Arachne and Rook both open Sheet 3, and beating Rook early counts toward Sheet 4. Boss pages print "opens the next sheet" when they do.

**Order is safe.** Story beats wait for each other, and P24, C7 and C8 wait for beats that have *played*, not just for pages bought or bosses beaten. Restoring P22 plays any beats still waiting, then S7, in one sitting, so the reveal can never be skipped.
- Only a beat whose boss **has been beaten** can wait. A player who opened Sheet 4 through the Vault King and never met Rook simply has no S5 yet. S7 needs S5 **or** S6, so nothing is blocked, and S5 plays whenever he is beaten.
- S5 needs only S3 (Arachne) before it. Someone who beats Rook first gets Odile's line about him waiting at the door at once, and S5 after Arachne.

### Check: is everything placed?
18 starting + 26 locked = 44 modules (decision `0030` added `in_flight_trigger` to P02, `orbit_gimbal` to P09 and `boomerang_vane` to P30; `0036` added `napalm_canister` to P13 and `cryo_spire` to P32). 12 starting + 18 locked + 4 pilot relics = 34 relics, plus one new relic. 3 starting + 6 locked bosses = 9. The Moth's old rule ("win once") is replaced by C3.

## 5. New bosses: your choice, with a nudge

*Accepted 2026-12-25.*

- A boss arrives only when the player restores its page. Until it is beaten once, it is the guaranteed boss of its act. Then the act rotates among all bosses unlocked there.
- **One newcomer at a time.** While one is unbeaten, other boss pages say "One fire at a time. – O.F."
- **The nudge**: the next sheet stays torn until that boss is beaten, so the story waits for you but never moves without you.
- **No walls**: a newcomer you keep losing to stays put and gets easier. Only losses *to that boss* count. After two, Odile hands over its dossier, which shows each attack's warning sign, and it starts with 15% less hull. After four, 30% less. For Act 3 newcomers the steps come after one and two losses, since few runs get that far. The help ends once it is beaten, and the kill counts in full.
- **The three starting bosses count as newcomers too**, so a player stuck on Ignis or Nyx before the first win gets the same help.
- **If two rules want the same act**: Nyx's guaranteed meetings come first, then a newcomer, then Known Route, then the normal rotation.
- **Nyx is not crowded out.** After S7, and again after S8, the next Act 3 arrival is always Nyx, even if a newcomer is waiting. Those are her two most important meetings.
- **Squad pages** add a second enemy group to an act. Each skirmish uses one group, and the map shows which. **Fights against the new group offer four draft cards instead of three**, so the harder route is worth choosing and never forced.

## 6. Permanent strength

Tier 1 is on Sheet 1. The rest sits in a side drawer of the desk, the **Crew Ledger**, and opens by winning at each Ascension rank.

| Tier | Needs a win at | Upgrades (cost) |
| --- | --- | --- |
| 2 | Ascension 1 | T2a Post Crew: 5% more boss recovery (18). T2b Mail Float: 25 Scrip at the start (14). |
| 3 | Ascension 2 | T3a Spare Plating II: +5 max hull (22). T3b Bigger Mailbag: third Wing Reserve slot (22). |
| 4 | Ascension 3 | T4a Third Look: second draft reroll (26). T4b Known Route: before a run, choose the boss of one act from those you have unlocked there (26). Hidden until some act has two. |
| 5 | Ascension 4 | T5 Safe Return: once per run, a killing blow leaves you at 10 hull (34). |

- T1 to T4 are worth about 20 hull per run. T5 is worth more than its 10 hull, because it also swallows the rest of the killing hit and buys another chance to finish. So the ledger is budgeted by result: **all of it together may raise the win rate by at most 10 points, T5 by at most 4 of those.** Never damage.
- **Pages that also add power** are counted apart, because they are choices, not flat bonuses: P25 Packed Lunch, P24 Deep Salvage, P27 Wider Bench and the squad pages' fourth card. Each may raise the Ascension 0 win rate by at most 2 points, and all of them together by at most 5. Barnaby's scarf cannot be lent: it heals 10 hull per fight won, more over a run than the whole ledger.
- Each can be switched off. All are off in challenges.
- `extra_wing_clamp` still stacks with T3b, for four Reserve slots at most.

**Reworked Ascension ranks** are in [the outline](../LONG_TERM_OUTLINE.md), section 3. Ranks and the chart are independent: a player can finish the story at Ascension 0, or climb without restoring boss pages.

## 7. Pacing

From a rough model that flies 3,000 imaginary players through the prices and gates above. **The player skill in it is assumed, not measured**: a casual player wins 30% of runs, a good one 66%. Both are shown staying at Ascension 0 for the story.

| | Casual | Good |
| --- | --- | --- |
| First win (middle half of players) | Run 1–4, typically 2 | Run 1–2 |
| Win on the very first run | about 30% | about 65% |
| Runs 1–10 that open something | about 80–95% | about 89–99% |
| Runs 11–30 that open something | about 51% | about 44% |
| Pages to choose between, runs 1–10 | about 4 | about 5 |
| Ending reached (middle half) | Run 28–35, typically 31 | Run 20–24, typically 22 |

- About 14% of casual players would still have no win after five runs, with the newcomer help counted. The four-run rule above is for them.
- **Climbing Ascension slows the story.** A casual player who goes up a rank after every win and never comes back down reaches the ending near run 48 instead of 31. So Odile's suggestion is always "Ascension 0" while a newcomer boss is waiting, but the game never lowers the rank by itself: the last choice stays, whichever pilot flies.
- Beating Act 3 newcomers takes most of the later runs. Between them the challenges, squads and leftover pages carry the interest. If playtests show a lull, bring P26 and P28-style pages later or add a second Mottle or Bruiser page. Do not raise prices.
- **A weaker start still works.** At a 22% win rate the first win is typically run 3, a quarter of players have none after five runs, runs 1–10 still open something 73–93% of the time, and the ending is near run 36.

## 8. The Post screen

One screen between runs, in this order:
1. **The result**: how far, Postmarks earned, each one stamped onto a card.
2. **Odile**: one line. If a story beat is waiting, it plays here (skippable, re-readable in the logbook).
3. **The chart**: affordable pages glow, sealed ones show their challenge, torn sheets show outlines.
4. **One suggestion** pinned by Odile, for players who do not want to think about it.
5. **Fly**: pilot, Ascension, go. Never more than two presses from the end of one run to the next.

**The first win gets its own moment.** Nyx's line plays, the desk is cleared, and the other four sheets unroll across the table, nearly all of it torn. This is what tells the player the game has just started.

**Winning on the very first run** is common, so it has its own landing: S1 and S2 play as one scene ([STORY.md](STORY.md), section 6), and all five sheets unroll at once.

## 9. What has to be built

| Piece | Size | Notes |
| --- | --- | --- |
| Page registry, Postmarks, save step | Medium | One data table for pages. `META_SAVE_VERSION` goes to 2. |
| Module and relic pools read from the save | Small | `pack1Only` becomes a set name. Relic and Bazaar rolls need the same filter, plus the element rule above. |
| Fixed and newcomer bosses in the map generator | Small | |
| Second squads per act | Medium | Enemies exist; each needs a balance pass at current values. |
| Post screen | Large | Mostly interface and art |
| Dossier, fourth draft card, Marked Card, Packed Lunch, Wider Bench, Standing Order, Deep Salvage, Rehearsals, Long Way Round | Small each | |

**Old saves are reset.** Decided 2026-12-25: everyone starts a fresh chart, with no carry-over of modules, pilots, bosses or Ascension. Settings (sound, controls) are kept.

**Rule changes to record first**: ADR-004 and META_RULES forbid permanent strength, and MAP_ECONOMY_RULES says all nine bosses rotate from the start.

## 10. How we will know it works
- First ten runs: most open something, and players can say what they want next.
- Buy choices are spread out. If over 80% of players buy the same page first, it is a corridor, not a choice.
- **Balance is tuned with the full chart unlocked**, at each Ascension rank. A fresh chart only gets a sanity check: runs are winnable, no dead drafts, first win around run 2–4.
