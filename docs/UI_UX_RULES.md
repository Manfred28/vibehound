# Run Flow, Diegetic Game UI & Pinned Barrel UX Rules (`UI_UX_RULES`)

## Core UX Invariants
1. **Game-First Diegetic Presentation (Zero Web-Dashboard Chrome)**: Every screen uses 1930s hand-painted aviation materials — weathered parchment charts, hammered riveted brass bezels, stitched saddle-leather straps, mahogany/walnut workbenches, cyanotype blueprints, and embossed wax seals — rather than flat dark-slate web containers.
2. **Zero Inventory Homework**: Between fights, the **Pinned Brass Ordnance Barrel Rack** stays bolted to the bottom of the Sky Chart, Draft Spoils, Boss Retrofit, Sky Bazaar, and Field Hangar screens so players can rewire chambers, swap with the 2 leather Wing Reserve pouches, apply Tune-Ups, and read the Plain-Language Chain Readout in one glance.
3. **Direct Chamber Rewiring**: Drag a module from one chamber or reserve pouch to another, or click one and then the other. Both swap at once and recompile the forward chain live. Clicking must keep working: touch and keyboard rely on it.
4. **In-Flight Contrast Discipline**: Cockpit HUD elements hug the outer corners in compact riveted brass bezels so 90%+ of the viewport belongs to the twilight dogfight and crimson enemy telegraphs always win contrast.

5. **If It Moves, You Can Go There**: On the Sky Chart, only stops you can fly to are in colour and moving. Everything else is a still grey silhouette, except the Act Boss, which always looms. Map scouts are a sign for "a fight", never a preview of the enemies inside. The player flies the plane with WASD, arrows or a drag and lands by staying over an open stop for about half a second; clicking a stop or pressing its number flies there by itself. Nothing on the map can hurt the player, and the whole Act always fits on one screen.
6. **The Painting Is the Interface**: Places (Bazaar, Field Hangar, plane select) put choices on things in the scene. Do not cover the painting with a dark overlay and a grid of cards.
7. **Every Menu Works Without a Mouse**: Arrow keys move between controls, `1`-`9` press the control with that `data-hotkey`, `Enter` confirms (`useMenuNavigation`). Full-screen layers carry `data-ui-layer` or `role="dialog"` so keys reach only the front one.
8. **Nothing Hides Behind Motion**: Motion follows the **Three-Moment Motion** rule (`VISUAL_RULES` #6: anticipation → execution → recovery), never delays input by more than a second, can be skipped, and turns off with the system's reduced-motion setting. Buttons click through `useUiSounds`; a control with its own sound sets `data-sfx="none"`.
9. **Bold What Is Compared**: Rule text goes through `RuleText` or `GlossaryText` (`Term.tsx`), which set the figures in bold. The effect of a thing outranks its flavour text, the free or main action outranks a paid one, and no text is under 11px.
10. **Plain Words**: Every word the player reads, in story and on items alike, should be one a person who has never flown a plane would use.
    - **Fine**, because everyone knows them: take off, land, sortie, cast off, wing, engine, propeller, hull, hangar, tailwind, barrel roll.
    - **Too technical**: bank or banking (say turn or move), cowling (nose), aileron, rudder, strut, fuselage, magneto, yaw, thermals, muzzle velocity, laterally.
    - Items say what happens, in the order it happens: "Hold still for 0.8s to gain +25% Crit Chance until you move." No "ICD", "payload", "origin" or "DPS".
    - Not sure? Ask whether a 12-year-old would need to look it up. `plainWords.test.ts` holds the banned list; add to it when a word turns out to confuse someone.

---

## Feature Family #9 — UI Quality Rubric & Scorecard (Target: `7.0 / 10`)

Every screen and standalone UI element is rated out of **10.0** across four equal axes (**2.5 pts each**):
- **Diegetic Game Feel (0–2.5)**: Physical 1930s brass/leather/wood/parchment craft vs generic flat HTML chrome.
- **Readability & Contrast (0–2.5)**: Crisp typography, WCAG AA contrast, instant glanceability, zero spreadsheet walls.
- **Flow & Affordance (0–2.5)**: Tactile feedback (`<= 200ms`), clear click targets (`>= 40px`), obvious state cues without hue-only reliance.
- **Viewport & Responsive Craft (0–2.5)**: Full 1440px desktop framing plus clean scaling on narrower/touch screens.

### Full Screens Scorecard

| Screen | Component | Pre-Redesign | Current Score | Target | Key Tactile Upgrade & Next Step to 9.0+ |
|---|---|---:|---:|---:|---|
| **Title Screen** | `TitleScreen.tsx` | 6.8 | **8.2** | 7.0 | Key art and lockup with a three-line painted menu and a propeller cursor; the paragraph and pill buttons are gone. *(Next: moving propeller in the key art, takeoff on launch)* |
| **Aerodrome Hangar (Plane Select)** | `PlaneSelectScreen.tsx` | 4.6 | **8.3** | 7.0 | Your plane stands full size on the turntable with its propeller turning; pilot photo and motto on the sheet. *(Next: a hangar-floor view of each plane)* |
| **War-Room Sky Chart** | `RunMapScreen.tsx` | 4.8 | **8.6** | 7.0 | The Act's own painting under the chart; you fly the plane yourself, with autopilot on click; living stops, landing ring. *(Next: scouts that scatter one by one, fog over later Acts)* |
| **Combat Cockpit HUD** | `HudOverlay.tsx` | 5.2 | **8.1** | 7.0 | Cylinder shows your real modules and turns the loaded chamber to the pin; boss bar sits at the bottom on desktop; low-hull glow; debug strip removed. *(Next: damage direction cue)* |
| **Workbench Draft & Spoils** | `NodeRewardModal.tsx` | 4.5 | **8.0** | 7.0 | Cards are dealt from the crate and slam into the rack; one emblem per module; `1`-`3` pick. *(Next: painted card art per module)* |
| **Act Boss Expansion & Retrofit** | `BossRewardModal.tsx` | 4.7 | **7.6** | 7.0 | Beaten boss stamped `DOWNED`; new chambers are hammered on one by one. *(Next: draw each retrofit on its blueprint)* |
| **Gilded Baron's Sky Bazaar** | `RunBazaarModal.tsx` | 5.0 | **8.6** | 7.0 | The Baron is in full view, talks back to what you do, and sells from one counter row. *(Next: Baron expressions, recorded voice)* |
| **Barnaby's Field Hangar** | `FieldHangarModal.tsx` | 4.6 | **8.2** | 7.0 | Anvil, plane and blueprint stand in the workshop and are the menu. *(Next: painted props to replace the drawn anvil and blueprint)* |
| **Pause, Victory & Defeat Logbook** | `EndModal.tsx` | 5.1 | **8.0** | 7.0 | Three-line pause menu; defeat shows the plane going down, victory shows it climbing, then a stamped logbook slides in. *(Next: route flown, drawn on the page)* |
| **Winghound Post (Buster's Chart)** | `PostScreen.tsx`, `PostScene.tsx` | — *(new)* | **7.5** | 7.0 | Odile's desk with a torn five-sheet chart; pages list what they add before you pay; short scenes play over the desk. *(Next: paint the two ending pictures, now drawn in code; portraits and desk painted from scratch, not repainted from existing art)* |
| **Flight Logs (Sorting Room, Rook's table, bolting table)** | `FlightLogScreen.tsx`, `SortingTray.tsx`, `BettingTable.tsx`, `OfferTable.tsx` | — *(new)* | **7.4** | 7.0 | One log page on Odile's desk; idle modules say why; Rook's hand lies face up; take-off is always in reach. *(Next: drag modules, a painted log page per owner)* |
| **Cockpit Switchboard (Settings)** | `SettingsModal.tsx` | 5.0 | **7.0** | 7.0 | Brass levers with pilot lamps; playtest data folded away. Still a list of settings. *(Next: one painted instrument panel)* |

### Standalone UI Elements Scorecard

| Standalone Element | Component | Pre-Redesign | Current Score | Target | Key Tactile Upgrade & Next Step to 9.0+ |
|---|---|---:|---:|---:|---|
| **Pinned Brass Barrel Rack & Leather Reserve** | `PinnedBarrelDock.tsx` | 5.0 | **8.1** | 7.0 | Drag and drop, emblems, two-line names, modules drop into place, current runs along the conduit. *(Next: test-fire preview)* |
| **Stitched Leather Flight Strip & Relic Charms** | `TactileChrome.tsx` (`FlightStripBar`) | 4.8 | **7.5** | 7.0 | One row on phones; charms engraved by relic family. *(Next: a drawing per relic)* |
| **Crimson Swallowtail Ribbon & Wax Seals** | `TactileChrome.tsx` (`CrimsonRibbonBanner`, `WaxSealStamp`) | — *(new)* | **7.9** | 7.0 | Ribbon unfurls and stamps land. |
| **Radio Chatter Transmissions** | `RadioChatterOverlay.tsx` | 7.2 | **7.5** | 7.0 | Unchanged. |
| **Bespoke Aviation Micro-Emblems** | `ModuleIcon.tsx` / `BrassScripIcon.tsx` | 7.0 | **7.6** | 7.0 | 39 module emblems in place of 4 shared ones, 6 relic family emblems. |

**Feature Family #9 Summary**: average **7.9 / 10** over 10 screens and 5 elements. These are self-assessed by the author of the 1.18.0 pass on a stricter scale than earlier versions of this table, so do not compare the numbers across versions. Re-score after a playtest.

### Mobile Usability Guarantees (Portrait `375×812` & Landscape `844×390`)
- **True Dynamic Viewport & Safe Areas**: `viewport-fit=cover`, `100dvh` root framing, and `env(safe-area-inset-*)` padding prevent notch or home-indicator clipping in both orientations.
- **Measured Sky Chart**: `layoutSkyChart` places stops in real pixels for the space it is given, left to right on wide screens and bottom to top on tall ones, and never draws a token under 44px.
- **`short:` Variant**: Screens under 520px tall (phones held sideways) get compact layouts through the `short:` Tailwind variant. Check 844x390 for every new screen.
- **Single-Row Collapsible Barrel Rack**: Combines brass chambers and stitched leather Wing Reserve pouches on one horizontal rail with a mobile `Hide/Show` toggle and a tap-to-inspect parchment slip containing explicit touch-sized `Sell` and `Done` buttons.
- **Mobile Landscape Combat HUD**: Always-visible Boss HP and Sky Event bar across all widths, `44×44px` brass Audio/Pause dials, compact top-left gauge housing, and a `68×68px` thumb `ROLL` button with live recharge fill and multi-charge readout (`×2`).
- **Rotate Prompt**: `RotateToLandscapeOverlay` asks for landscape before a fight.

- **Reload & Recharge Readouts (Phase 2)**: Gun cards show a brass `Reload Xs` tag (`+` cards show their own value). Inspecting a gun in `PinnedBarrelDock` shows its compiled reload (with the unmodified reload struck through when they differ). Linked pipes carry a brass pressure gauge showing average link power (`>=80%` full, `40–79%` amber, `<40%` muted slate — never crimson) with needle angle, and inspecting the link displays a single computed line. During flight, `BarrelCylinder` drains and refills recharging payload chambers from `HudSnapshot.linkCharge` (or dims them statically under `prefers-reduced-motion`).
