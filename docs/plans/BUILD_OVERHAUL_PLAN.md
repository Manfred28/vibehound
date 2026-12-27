# Build Overhaul Plan

**Status**: proposed, nothing here is built except the build lab (PR 53). **Written**: 2026-12-27, balance version `1.18.30`.

**Goal**: builds you can plan for, that visibly come together, without any of them deleting the screen. A finished combo may deal 3–5x a plain one-gun stack. The plain stack stays good enough to win.

## How to use this plan

- Phases are ordered. Each is one PR (or the split named in it), with its own decision record starting at `0038`.
- **[measured]** numbers were flown on a throwaway prototype on 2026-12-27. Everything else is a **starting value**: build it, run the lab, tune it, and write the final number in the decision record.
- Every PR that changes combat runs the checks in `AGENTS.md`, plus `npm run build-lab`, and bumps `BALANCE_VERSION`.
- Player text stays short. Example card texts below are the length to aim for.

| Phase | What | Depends on |
| --- | --- | --- |
| 0 | Lab: retrofits, relics, best-slot test | PR 53 |
| 1 | Outliers and one bug | 0 |
| 2 | Show reload and recharge | 1 |
| 3 | Squads by Altitude | 1 |
| 4 | Rerolls that fit your build | – |
| 5 | Link cards | 0, 1, 2 |
| 6 | Lone Wolf relic | 0, 1 |
| 7 | Boss retrofits | 0, 1, 5a |
| 8 | Rare guns | 0, 1, 5a |
| 9 | Second wave | 7, 8 |

Phases 2, 3 and 4 touch different files and can run side by side.

---

## Phase 0 — Extend the build lab

Without this, retrofits, relics and rares cannot be checked.

**Files**: `scripts/buildLab.ts`, `scripts/lib/labBuilds.ts`, `scripts/lib/labWorker.ts`, `src/game/__tests__/buildLab.test.ts`, `docs/VERIFICATION_RULES.md`.

1. `--retrofits a,b`, `--relics x,y`, `--reserve "heavy_brass+ tri_fan"`: passed into `toBarrel`, `compileBarrelPlan`, the defense profile and `startEncounter`. The reference always flies without them.
2. `--retrofit-slot double_stamped=3`: the chamber of a slot-based retrofit (phase 7).
3. `--sweep retrofits`: flies the reference, all themed builds and the 8 strongest hunt builds with each retrofit, and prints the gain over the same build without it. Same for `--sweep relics`.
4. `--squad-ward 0.8`: seconds of arrival ward (phase 3). `--squad-hull` exists already.
5. A `hull lost` column for squads, from `stageDamageTakenHull`. The plane is refilled each frame, so this counts hits, not deaths.
6. **Best-slot test**, `--best-slot <module>`:
   - Draft 60 seeded barrels per tier with `rollModuleDraftChoices` and `pickBestDraftChoice`, then add the module.
   - Rank every legal position by `estimatedDps`, then fly the best 3, the middle one and the worst.
   - Compare fixed rules: first slot, last slot, first gap, last gap, before the strongest gun, before the last gun.
   - **Pass**: no rule finds the best position in more than 60% of barrels, and the best position beats the middle one by at least 15%. A card that fails is a blanket buff: change it or cut it.
7. Add these as named regression builds, so their numbers print on every run:

```
early  flak-pincer    flak_canister tri_fan in_flight_trigger glacial_pincer
mid    ring pincer    burst_clock rivet_bolt on_hit_trigger ring_volley heavy_brass+ glacial_pincer+
late   ring saw       ring_volley voltaic_choke homing_vane armor_shredder+ pierce_choke+ burst_clock+ thermal_overpressure+ sawtooth_disc+
late   rivet bounce   twin_barrel+ burst_clock ricochet_fins rivet_bolt+ on_bounce_trigger heavy_brass+ tri_fan rail_slug+
```

**Done when**: `--sweep retrofits` runs on the 10 existing retrofits and its results are in the decision record. Some existing ones may already be outliers.

---

## Phase 1 — Rein in outliers, fix Burst Clock

### 1.1 Bug: Burst Clock does nothing for a linked gun

Only `emitWithRelicAugments` in `playerUpdate.ts` reads `burstRepeats`. A payload never bursts, but still pays the damage penalty. Adding Burst Clock+ to the Rail Slug in `Rivet+ → On-Crit → Rail+` lowers boss DPS from 158 to 134 **[measured]**. With the fix below it is 220.

- In `fireTriggerPayload` (`ordnance/emitCast.ts`), queue `burstRepeats - 1` more casts in `world.delayedMythicCasts`, 0.07 s apart, at the same fixed origin and angle.
- All repeats use the relay power the first cast got. They do not spend the charge again.
- `DelayedMythicCast` gains `rootShotId`, and `updateDelayedMythicCasts` passes it on. Without it the volley falloff below misses them.
- Do the same in `launchCarriedOrbiters`, with `orbitCarrier` set and skipped if the carrier is gone.

### 1.2 Glacial Pincer: the clap

The card says 27 damage. If both blades and the clap land, it deals about 2.2x that (2.4x for `+`), and every extra pair claps again on the same cat.

- Clap bonus `1.35 / 1.55` → `0.80 / 0.92` (`pincerClapBonusMult` in `buildCastNode`). Lower the `Math.max(0.85, …)` floor in `detonateGlacialPincerClap` to `0.5`.
- One cast's first clap on an enemy hits in full, further claps from the same cast deal `35%`. Key it by world, `rootShotId`, enemy and cast, not by time.
- Card: "Two ice blades that clap shut. Extra pairs clap weaker on the same foe."

### 1.3 Volley falloff

One player volley (one `rootShotId`, including everything it triggers) hits the same enemy in full 12 times. Every further hit deals `35%`.

- New `ordnance/volleyFalloff.ts`: `getVolleyPower(world, rootShotId, enemyId)`. Counts live on the world and are cleared by `resetWorld`. Drop a root's counts 6 s after its last hit.
- Apply it in `bulletHit.ts`, `blastHit.ts` and the clap. Arcs and burns follow, since they are based on the hit.
- Pass `rootShotId` in the `fireTriggerPayload` calls that leave it out: `emitBeam.ts`, `zones.ts`, `fireZoneExpireTriggers`. Id 0 means no falloff.
- Each Burst Clock repeat of a **root** gun is its own volley, as today.
- **Warning from the prototype**: root ids restart every fight. Counters kept outside the world leak between fights and make ordinary builds look badly hurt.
- Glossary: "Crowded Hits: after 12 hits from one volley, more hits on the same foe deal 35%."

### 1.4 On-Bounce recharges

On-Bounce is one of the links that ignore recharge, so shots × bounces × payload shots multiply without limit.

- Add `on_bounce` to the recharging triggers with its own floor: `RELAY_MIN_POWER` stays `0.1`, On-Bounce uses `0.4`.
- Power `0.9 / 1.1` → `1.2 / 1.5` to make up for it in small builds.
- Add it to `RECHARGING_LINK_RATE` in the estimator (start at `1.3`).

A simple falloff per bounce was tested and is not enough: each shot already triggers at most twice, and the strongest build stayed above 7x **[measured]**.

### 1.5 A bounced shot no longer homes

With Homing Vane, Sawtooth Disc bounces off a wall and curves back into the same boss again and again. Without homing the build falls from 8,931 to 2,213.

- In `applyBulletHoming`, return early if `b.hasBounced`. Boomerang and orbit are not affected.
- Homing Vane's card: "… until the shot bounces."

### 1.6 Single guns

| Gun | Now | New | Ratio to the middle gun, when alone: Act 1 / 2 / 3 **[measured]** |
| --- | --- | --- | --- |
| Blight Wasp | 12 / 15 damage | 10 / 12 | 1.8 / 1.8 / 1.8 → 1.4 / 1.4 / 1.6 |
| Flak Canister | 10 / 13, spread 24° | 14 / 18, spread 18° | 0.4 / 0.6 / 0.4 → 0.6 / 0.9 / 0.7 |
| Gravity Vortex | 18 / 25 | 24 / 33 | 0.8 / 0.6 / 0.4 → 1.0 / 0.8 / 0.5 |

Leave alone: Chaff Canister (it is there to clear bullets) and Brass Nova (weak as the only gun, 1.0–1.7x when linked, which is its job).

### What 1.2–1.5 do together

Boss DPS, ratio to the reference of the act **[measured, 4 maps each; 1.6 not included]**:

| Build | Before | After |
| --- | --- | --- |
| Act 1 Flak → In-Flight → Pincer | 6.9x | 2.3x |
| Act 2 Ring Pincer | 6.3x | 3.0x |
| Act 3 Ring Sawtooth | 8.6x | 4.4x |
| Act 3 Rivet → On-Bounce → Rail | 8.0x | 4.1x |
| Act 3 Sawtooth → On-Bounce → Rail | 4.2x | 2.3x |
| Act 2 Sawtooth → On-Bounce → Rail | 1.2x | 1.0x |
| Act 1 Sawtooth → On-Bounce → Rail | 1.3x | 1.2x |
| Plain stacks, crit, fire, lightning, Flak link | 0.5–2.2x | unchanged |
| Acid (Act 3) | 991 DPS | 969 DPS |
| Frost (Act 3) | 1.9x | 1.6x |

A new hunt with everything on found nothing above `4.9x` in any act. The strongest builds left are one gun with several elements (Shock, Rime and Burn on Sawtooth or Hoarfrost). Watch them when adding phase 6.

**Rejected**: weakening repeat hits of the *same* shot (0.5–0.7 per hit). It left the Sawtooth build near 6x and also hit plain Sawtooth builds.

**Still too weak, look at next**: the Act 2 orbit build (0.6x) and Act 2 frost build (0.8x). Raise Orbit Gimbal around the plane to `+45% / +70%` and check again.

**Tests**: a payload bursts and spends one charge; the 13th hit of a volley is weaker and a new fight starts fresh; second clap of a cast deals 35%; On-Bounce never falls below 40%; a bounced homing shot flies straight.

**Done when**: no regression or hunt build is above 5x, no ordinary themed build lost more than 10% (Pincer builds excepted), and `run-sim` win rates stay within 5 points at Altitude 0 and 3. Retune flight logs that hand out Pincer, Sawtooth or Blight Wasp with `flight-sim`.

---

## Phase 2 — Show reload and recharge

Two words, used everywhere: **reload** is how often a gun fires. **Recharge** is how long a linked gun needs to get back to full power (half its reload).

1. **Cards** (`ModuleCard` in `SceneShell.tsx`, used by crates, Bazaar and Hangar): a small brass tag on every gun, `Reload 0.72s`. The `+` card shows its own number.
2. **Dock** (`PinnedBarrelDock.tsx`), when a gun is inspected: `Reload 0.49s` with the unmodified number struck through if they differ. Take it from the compiled `CastNode`, so Rapid Breech, tune-ups, relics and retrofits count.
3. **Link gauge**: on the pipe between two linked guns, a small pressure gauge with the average power, such as `78%`. Three states: 80% and up full, 40–79% amber, below 40% low. Use a needle position as well as colour. Never crimson, which belongs to enemy danger.
   - New `getLinkPower(plan, binding)` in `chainReadout.ts`. Take it from the hit and recharge numbers in `estimateNodeCycleDamage`; split that function so there is one source.
   - Links that do not recharge show `Full`.
4. **One line when the link is inspected**, built from real numbers:
   - "Rivet hits every 0.28s, Rail needs 0.36s to recharge: about 78% power."
   - Several shots landing together: "3 hits land together and share one charge: about 40% power each." (Use the computed number.)
   - Not recharging: "Fires at full power on every crit."
5. **In flight**: the HUD already draws the barrel (`BarrelCylinder` in `HudOverlay.tsx`). The linked gun's chamber drains when it fires and refills as it recharges. `hudSnapshot.ts` sends `linkCharge: Record<slot, 0..1>`. Do not send it faster than the HUD already updates. With reduced motion, dim the chamber instead of animating.
6. **Glossary**: add `reload` and `recharge`, and link both words in card text.

Not doing: a one-line lesson such as "slow gun first, heavy gun second".

**Docs**: `UI_UX_RULES.md`, `ORDNANCE_RULES.md`. **Tests**: `getLinkPower` for one shot, several shots, Rapid Breech on the payload, a link that does not recharge, and a chain of three. **Check by eye** on desktop, tablet and phone.

---

## Phase 3 — Squads by Altitude

### The problem

- In Act 3 at Altitude 0, even the plain stack kills 80% of cats within 1.5 s of entering.
- Cats enter one at a time, every 0.72 s, so a strong build waits for targets and every fight takes at least about 20 s.
- More hull alone slows ordinary builds most. At 2x, a typical Act 3 build goes from 25 s to 45 s and a finished one stays under 20 s.

### Three levers

1. **Next cat comes early**: while 3 or fewer cats are alive or announced, the next one is called after 0.15 s. The 0.9 s edge warning stays. Strong builds finish sooner and meet several cats at once.
   - `waveSpawner.ts`, after the queue timer. Delete `getDynamicSpawnRateMult` in `wavePacing.ts` if it is still unused, or replace it with this rule.
2. **Arrival ward**: a cat takes 75% less damage for a moment after entering. It adds the same short time to every fight, so it slows a strong build far more than a weak one.
   - Set `spawnWardTimer` and `spawnWardMax` for regular cats and elites in `enemySpawner.ts`. Ward damage reduction and drawing exist already.
   - `giveStrayRelic` sets a longer ward on some aces. Keep the longer of the two.
   - It must read as "not yet": a short shimmer that visibly runs out, no sound per cat.
3. **More cats**, then a little hull, only at the top.

### By Altitude (Acts 2 and 3; Act 1 never changes)

| Altitude | Next cat early | Ward | Extra light cats per wave | Extra squad hull |
| --- | --- | --- | --- | --- |
| 0–2 | yes | – | – | – |
| 3 | yes | 0.8 s | – | – |
| 4 | yes | 0.8 s | – | existing +12% (bosses too) |
| 5 | yes | 1.0 s | +1 | +12% |
| 6 | yes | 1.2 s | +2 | +25% |

- Put the ladder in `ascension.ts` as `getSquadRules(rank, act)`. Flight logs and duels never use it.
- Extra cats go through `buildWaveRosterForEncounter`. Escorts of elites and minibosses get them too, except `armored_escort`. The fire budget of 3 attackers stays.
- Rank text, for example 3: "Bad Weather: … Cats arrive behind a brief shield."

Flown at Altitude 3 **[measured, 6 maps, before phase 1]**. `popped` is the share dead within 1.5 s:

| Act 3 build | Now | Early + ward 0.8 s | Early + ward 0.8 s + 2 cats | Early + ward 1.2 s + 2 cats + 25% hull |
| --- | --- | --- | --- | --- |
| Typical | 23%, 42 s | 7%, 38 s | 5%, 49 s | 0%, 58 s |
| Plain stack | 57%, 24 s | 24%, 22 s | 22%, 27 s | 6%, 30 s |
| Finished crit | 96%, 20 s | 48%, 18 s | 55%, 21 s | 38%, 24 s |
| Strongest frost | 100%, 19 s | 93%, 14 s | 96%, 16 s | 85%, 18 s |

At Altitude 3 the typical build is no slower than today, and the finished crit build pops half as many cats. The very strongest builds still pop most, which is what phase 1 and the 5x limit are for.

**Done when**: at Altitude 3 the plain Act 3 stack pops at most 30% and the typical build clears in 45 s or less; at 6 the typical build clears in 60 s or less; win rates in `run-sim --asc 0,1,2,3,4,5,6 --ledger` fall or hold from each rank to the next. If a rank drops more than 6 points, remove cats before shortening the ward.

**Docs**: `META_RULES.md` 4, `ENEMY_RULES.md`. **Tests**: the ladder table, no change in Act 1, the longer ward wins, an early spawn keeps its warning.

---

## Phase 4 — Rerolls that fit your build

Normal crates stay random. A **rerolled** crate always holds at least one card that fits.

- `rollModuleDraftChoices` gets `guaranteeFit?: boolean`. `rerollRewardModules` in `useRoguelikeRun.ts` and `scripts/lib/combatRun.ts` set it, for free and paid rerolls.
- A module **fits** if one of these holds. Draw evenly from all that do:
  1. It is a trigger, and the barrel has more guns than triggers + 1.
  2. It is a gun, and a trigger is waiting for one, or the barrel has only one gun and a trigger.
  3. It is a payoff whose element is owned, or the enabler for a payoff that waits.
  4. It upgrades an owned module to `+`.
  5. It shares `crit_synergy` or `bounce_synergy` with an owned trigger or gun.
  6. It is a link card and the barrel has two guns (phase 5).
- Leave out the cards of the crate that was swapped away. If nothing fits, roll as today.
- The other two cards stay random. Storm Front's `+` and the trigger lesson still apply.
- The fitting card carries a wax seal, "Fits". The reroll button says "New crate, one card fits".
- Prices stay `100` and `125`.

**Expect**: a specific pair stays hard to plan for in Act 1 (about 5% from crates alone), but a reroll now always moves the build forward.

**Done when**: over 500 seeded crates every reroll holds a fitting card when one exists, no single module is in more than 12% of them, and `run-sim` win rates rise by at most 4 points.

---

## Phase 5 — Link cards

A link card works in the **gap between two guns**, and it matters what is on either side. Its place inside the gap does not matter. Anywhere else it is idle and says so. They are `modifier` modules with a new blueprint field `link`, like Orbit Gimbal between two guns.

**When offered**: only once the run owns two guns, and at most one per crate. Early crates stay as focused as today. They are priced at 60 and unlocked on one new Chart page, sheet 2, "Pipework".

### 5a — Compiler groundwork (own PR, no gameplay change)

`npm run engine-trace` must show no difference.

- `compileSequence` tracks `activeCarriers: CastNode[]` instead of one carrier. A trigger binds every active carrier to the same payload node.
- A pending trigger has `fanOut` (how many guns it fires, 1 today), `branchPower`, and `rejoin` (whether all of them carry the next trigger or only the last).
- Relay charge is keyed by `trig.payload.sourceSlotIndex`, not by the trigger's slot. Two branches then recharge apart, and two carriers of one payload share its charge.
- `gapEffects` collects link cards until the next gun closes the gap. A gun's reload may change when the gap closes: update the block's `fireIntervalSec` too.
- `chainReadout.ts`: `getBarrelChains`, `describeNode` and the pipe drawing follow every branch, not only the last trigger.
- `estimateNodeCycleDamage` counts a shared payload once, with the hits of all its carriers.
- `modifierFitsGun` and `describeIdleModule` learn about gaps. `optimizeBarrelOrder` in `barrelPolicy.ts` must try link cards in every gap, or the test pilot will never use them.

### 5b — First three cards

| Card | Base | `+` | Details |
| --- | --- | --- | --- |
| **Counterweight** | The gun before fires half as often. The gun after deals +80%. | +120% | Reload x2 for the gun before (its recharge too, if it is a payload). Multiplies like trigger power. Works without a trigger. |
| **Y-Pipe** | This trigger fires the next two guns, at 60% power each. A trigger after them listens to both. | 75% each | Needs a trigger in the gap and two guns after it with no trigger between them. |
| **Hand-Me-Down** | When a shot fires the next gun, each pierce and bounce it has left adds +15% damage. | +22% | Counts what is left at that moment, at most 8. `fireTriggerPayload` gets a `spare` number from the shot. Beams and Siren use the gun's own pierce and bounces. |

- **Counterweight on links that do not recharge** (On-Crit, On-Kill, On-Shatter) is a net loss: half the shots at 1.8x. Show in the dock: "On-Crit does not recharge, so this costs damage."
- **Hand-Me-Down with the first hit**: pierce is spent after the hit, so the first enemy sees the full amount.

### 5c — Four more

| Card | Base | `+` | Details |
| --- | --- | --- | --- |
| **Funnel** | The gun before fires one shot. Each shot it gives up adds +25% to the next gun. | +35% | At most +200% / +280%. The one shot keeps the damage of a single shot. Burst repeats are not merged. |
| **Crossfeed** | The next gun also gets the first gun's element, at full strength. | Works both ways | Ignite, Chill stacks, Acid stacks, Charge and its arcs. The first gun keeps them. Stacks add, at most 4 per hit. |
| **Chain Letter** | The next gun gets +50% for each trigger before it in the chain. | +65% | One to three triggers: +50 / +100 / +150%. Adds up with other damage mods. |
| **Alternator** | Two guns that take turns reload side by side. Each swap adds +10% damage, up to +60%. A trigger after them listens to both. | +15%, up to +90% | See below. |

**Alternator** goes in a gap with no trigger.
- Guns that take turns are weak because their reloads add up: about 480 boss DPS against 2,200 when linked. Here the pair needs only the *longer* reload for both shots, so each block waits half of it.
- The swap bonus applies to the gun and everything it sets off. It resets after 1.5 s without firing.
- `Rivet, Alternator, Flak, On-Hit, Rail`: both Rivet and Flak fire the Rail, and share its charge.
- With Full Salvo there are no turns. The bonus then grows with each salvo, so the card still does something.

**Done when**: each card passes the best-slot test in the tiers with two or more guns, no hunt build with it is above 5x, and its best build beats the same barrel without it by at least 20%.

**Bookkeeping per module**: `ModuleArchetypeId`, blueprint, `MODULE_ROLES`, `ModuleIcon`, Chart page, `chainReadout`, choice log, tests. Module counts in tests and docs change.

---

## Phase 6 — Lone Wolf (relic)

"With only one gun in the barrel, the module right before it counts twice."

- Bucket `barrel_order`, price 110. `isRelicUsable`: exactly one gun in the barrel, with a modifier or multicast before it.
- In `compileSequence`: if the barrel has one projectile, accumulate the module in the nearest filled chamber before it twice. Guns in the Wing Reserve do not count against it.
- Every number applies twice, multicast penalties too. Burst Clock has to be spelled out, because repeats use `Math.max` today: 2 → 3 volleys, `+` 3 → 5, penalty twice.
- The dock marks the doubled chamber with "x2".
- One gun is already strong, so this is for the choice, not the power. **Limit**: at most 1.35x over the same barrel without it, for the 8 strongest one-gun builds, and nothing above 6x. If it is over, the second copy counts half.

---

## Phase 7 — Boss retrofits

Ten new ones, for a pool of 20. A boss still offers 3. Reward screen and dock preview work as today.

**Groundwork**
- `BarrelState.retrofitSlots: Partial<Record<RetrofitId, number>>`, default `{}`, filled in by `saveMigration.ts` and wherever a barrel is created.
- Slot-based retrofits are fitted with the tune-up fitting flow, drawn as a gold collar, and stay on the **chamber**. A chamber can hold one collar and one tune-up. The Hangar's "move" station moves collars too.
- `rollAirframeRetrofitChoices` takes the barrel and leaves out retrofits that would do nothing or clash (table below).

**General limits**: a retrofit may raise a build that suits it by 1.3–1.8x, never a hunt build above 6x. Lone modules counted by several retrofits apply **once per gun**, tracked by slot.

### 7a — First batch

| Retrofit | Effect | Limits |
| --- | --- | --- |
| **Full Salvo** | All guns that take turns fire together. | Reload is the longest one +15%. With no trigger in the barrel, +20% damage (this absorbs the "Direct-Fire" idea). Needs two chains. Not with Twin Breech Split. |
| **Forked Trigger** | Every trigger fires all guns up to the next trigger, at 75% each. | A trigger with one gun stays at full power. Only the last gun carries on the chain. |
| **Clockwork Wingman** (slot) | The chosen gun, with its mods and what it triggers, moves to a drone that aims and fires by itself at 80% power. | Fastest reload 0.35 s. Aims within 620px. Never the only chain. Its shots do not count as volleys for Metronome, Capacitor, Echo or Palindrome. One drone. |

**Forked Trigger and Y-Pipe live together.** They differ in what happens after the fork:

| | Guns fired | Power each | Next trigger listens to |
| --- | --- | --- | --- |
| Y-Pipe alone | next 2 | 60% (`+` 75%) | both |
| Forked Trigger alone | all up to the next trigger | 75% | the last one |
| Both, same gap | all up to the next trigger | 75% (`+` 85%) | all of them |

So Forked Trigger makes wide endings, Y-Pipe makes forks that join again, and together they do both. `Rivet, On-Hit, Y-Pipe, Flak, Arc, On-Crit, Rail` fires Rail from the crits of Flak and Arc. Shared charge and volley falloff keep this bounded, but it is the first combination to hunt with.

### 7b — Second batch

| Retrofit | Effect | Limits |
| --- | --- | --- |
| **Sympathetic Breech** | A linked gun inherits the modifiers of the gun that fires it. | Full pierce, bounce, homing and elements. Half of damage and crit. No fire rate, no multicast, no link cards. Only from the gun directly before, only that gun's own modifiers. |
| **Two-Way Manifold** | Modifiers also work for the gun before them. | Full effect, but only 60% of damage bonuses. No multicasts, no link cards. Not with Master Chamber. (Renamed from "Cross-Feed Manifold", which is too close to Crossfeed.) |
| **Wing Rack** | Modifiers and multicasts in the Wing Reserve work for every first gun of a chain. | Half their numbers, elements in full, at most +1 shot in total, no Ring Volley. |
| **Prismatic Chamber** (slot) | The gun here changes element every volley: fire, frost, acid, lightning. | 2 Chill or 2 Acid per hit. Unlocks every elemental payoff in drafts. One at a time, not all four at once. |

With Sympathetic Breech and Two-Way Manifold together, a modifier still reaches each gun once, at the better of the two rates.

### 7c — Third batch

| Retrofit | Effect | Limits |
| --- | --- | --- |
| **Double-Stamped** (slot) | Whatever is in this chamber counts twice. | Gun: fires again 0.12 s later at 70%. Modifier or multicast: applied twice (Burst Clock as in phase 6). Trigger: fires the payload again at 60%, sharing the charge. Link cards: once, and the dock says so. |
| **Roll-Dump** | The barrel fires 35% slower. Every Barrel-Roll fires all of it at once. | At most one dump per 0.6 s, and only with an enemy in the arena. While owned, nothing cuts the time between two rolls below 0.6 s, so Spring-Loaded Breech cannot make the plane untouchable. Extra roll charges stay. |
| **Pinball Breech** (last, optional) | Every shot bounces twice more, +10% damage per bounce up to 3. | 20% slower, 12° wider, 40% longer flight. Only after phase 1: before the On-Bounce change, bounces and flight time alone took a 5.4x build to 8.4x **[measured]**. |

**Dropped**: Orbital Ring-Mount and Boomerang Breech (Orbit Gimbal and Boomerang Vane exist), Feedback Loop / Loop Fuse, Direct-Fire as its own retrofit.

**Optional, cheap**: **Skeleton Breech**, +30% damage and +10% crit on the first gun per empty chamber, at most 5. With all six chambers empty it did only 0.7x with Rail and 1.2x with Pincer **[measured, before phase 1]**. Check it with Hairpin Capacitor first: that pair may be the whole build.

**Files**: `airframeRetrofits.ts`, `chainCompiler.ts`, `playerUpdate.ts`, `flight/barrelRoll.ts` (Roll-Dump), new `ordnance/wingman.ts` and its renderer, `draftPool.ts` (Prismatic), `BossRewardModal.tsx`, `PinnedBarrelDock.tsx`, `runMap/hangar.ts`, `telemetryLog.ts`.

**Done when**, per batch: `--sweep retrofits` shows each one at 1.3–1.8x for at least one themed or hunt build and above 0.9x for the reference (Full Salvo, Forked and Wingman need two guns, so use a two-gun build there), and nothing passes 6x. `run-sim` compares win rates before and after.

---

## Phase 8 — Rare guns

"You can't count on getting one, but you are happy when you do." Rares differ by their rules, not by bigger numbers, so `ORDNANCE_RULES.md` rule 2 becomes: two states only, plus a few rare modules that work differently.

### Rules shared by all three

- **One is out at a time. Firing again feeds it.** So 50 triggers are 50 feeds, never 49 wasted shots.
  - At the **end** of a chain, every trigger feeds it.
  - At the **start**, your gun fires at its normal pace, each shot is a feed, and the rare's own hits set off the next gun.
- One feed adds what a normal shot would have dealt: `damage × shots × power`. It arrives at the link's recharge power.
- Feeds within 0.12 s are added up into one, for clarity and frame rate.
- Growth drains over time. **Size has a cap, damage does not.** Volley falloff does not apply to feeds, because they are already added up.
- New `ordnance/livingWeapons.ts` owns the state (`world.livingWeapons`, cleared by `resetWorld`), feeding, draining and caps. `emitBullets` hands the cast over before it spawns anything.
- Tail Gun and Wing Guns never feed. A Double-Stamped rare feeds twice.

| Rare | Reload, damage | Each feed | What makes it special |
| --- | --- | --- | --- |
| **Cryo-Spire** | 0.70 / 0.62 s, 20 / 27 | A Chill pulse to everything in its field, and +6% radius (at most +80%, drains 15% a second). Aimed more than 1.5x its radius away, it moves there and keeps its size. | Your other shots that fly through it gain +1 Chill and +30% damage, once each. Melts after 4 s without a feed. |
| **The Big One** (`big_mine`) | 0.80 / 0.70 s, 34 / 45 | Adds its damage to the blast and +8px radius (130 to 240). | Waits until a cat comes within 84px, arms in 0.4 s, and grows by itself for 5 s, +20% of a shot per second. Your other shots pass through and add half their damage. Stores at most 12 feeds; above the base it drains 8% a second after 3 s unfed. After it blows, the next shot starts a new one. |
| **Queen Wasp** (`queen_wasp`) | 0.55 / 0.48 s, 16 / 21 | She dives at the nearest cat at once. | Hunts all fight and stings at 40% every 0.6 s on her own. Each kill adds a drone, up to 6 (8), +8% dive damage each. One drone leaves every 8 s without a kill. |

- **Cryo-Spire** leaves the common pool. Hoarfrost Needle and Cryo Choke keep frost open to everyone. Multishot adds full damage now (it was half a shot) and no longer widens it by itself: feeding does. Never touches enemy bullets (`ORD-R2`).
- **The common Clockwork Mine stays.**
- **Links**: a spire pulse, a mine blast and a dive each set off On-Hit once, as blasts do today. The Big One's blast also counts as On-Expire.

### Getting one

- Never in normal crates or rerolls, and not in the Bazaar.
- 20% at each Ace Elite, in place of one of its three cards. 20% after the Act 1 and Act 2 bosses, as an extra card you may leave. With about 1.8 elites on a random route, 55–60% of runs see at least one.
- Not again after it was offered in this run. A rare cannot fuse, so its `+` comes from the Hangar forge.
- Blueprint field `rare: true`, an indigo and gold card frame, and its own sound when dealt.
- Chart: Cryo-Spire stays on `P32`, The Big One goes on `P02`, Queen Wasp on one new page on sheet 3.
- Existing saves: a Cryo-Spire in a running barrel becomes the rare version. No migration needed, since the id stays.

**Build Cryo-Spire first**, alone, and judge the feeding idea before the other two.

**Done when**, per gun: alone and linked it is 1.2–1.6x the middle gun, a build made for it reaches 3–5x, no build passes 6x, Queen Wasp pops at most 80% in Act 2, 50 feeds in one second stay inside the frame budget, and feeding is easy to see. `run-sim` shows no plane needs a rare to win.

---

## Phase 9 — Second wave

Only after 7 and 8 have been played.

- **Slow Burn** (rare modifier): burn ticks of the next gun count as hits for On-Hit. Limits: On-Hit only, at the link's recharge power, at most 3 times a second in total, and never from a burn that this caused. Needs a written exception to `ORD-R12`.
- **Copy Press** (rare modifier): copies the module to its left. Not triggers, guns or other rares.
- **Open Circuit** (rare modifier): the next On-Hit link ignores recharge, at 50% power. Only makes sense once players can see recharge (phase 2).

**Dropped for good**: Loop Fuse, Pressure Valve, Sun Lance, Collapsing Star, position bonuses on Heavy Brass and Rapid Breech, a "slow gun first" lesson line.

---

## Keeping it balanced

1. **Two limits.** Without relics and retrofits, no build above **5x** the reference. With them, none above **6x**. Boss hull for late Altitudes is set against 5x.
2. **Two floors.** A themed build stays at 0.8x or more. A gun stays within 0.5–1.75x of the middle gun, alone or linked, unless its role says otherwise (Chaff, Nova).
3. **For every new module, retrofit or relic**: hunt with it, run the regression builds, and for link cards the best-slot test. Put the numbers in the decision record.
4. **When something is too strong**, in this order:
   1. Find the cause: remove one module at a time with `--build`.
   2. Fix the thing that multiplies (shots × triggers × repeat hits), not the damage number.
   3. Check the ordinary themed builds. If they lose more than 10%, the fix is too wide.
5. **When something is too weak**, first check that it works at all. Burst Clock looked weak on linked guns because it did nothing.
6. **Once phase 1 is in**, add `--check`: exits `1` if a regression build passes the limits. Run it by hand before balance PRs first; it can go into CI when it has been stable for a few PRs.
7. **The lab is not a player.** It refills hull, holds bosses in phase 1 and flies one autopilot. Win rates come from `run-sim`, and how it feels comes from playing. Ask for a playtest after phases 1, 3, 5b, 7a and the first rare.

## Open questions

- Should Altitude 0–2 also get a short ward in Act 3? The plain stack pops 80% there. This plan leaves it, because early Altitudes may be easy.
- With all of phase 5 the pool has 51 modules. If combos get harder to find despite the rerolls, retire Armor Shredder first: most of what it does is flat damage.
