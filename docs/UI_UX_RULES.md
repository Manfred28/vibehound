# Run Flow, Diegetic Game UI & Pinned Barrel UX Rules (`UI_UX_RULES`)

## Core UX Invariants
1. **Game-First Diegetic Presentation (Zero Web-Dashboard Chrome)**: Every screen uses 1930s hand-painted aviation materials — weathered parchment charts, hammered riveted brass bezels, stitched saddle-leather straps, mahogany/walnut workbenches, cyanotype blueprints, and embossed wax seals — rather than flat dark-slate web containers.
2. **Zero Inventory Homework**: Between fights, the **Pinned Brass Ordnance Barrel Rack** stays bolted to the bottom of the Sky Chart, Draft Spoils, Boss Retrofit, Sky Bazaar, and Field Hangar screens so players can rewire chambers, swap with the 2 leather Wing Reserve pouches, apply Tune-Ups, and read the Plain-Language Chain Readout in one glance.
3. **Single-Click Chamber Rewiring**: Clicking one brass chamber (or leather reserve pouch) and clicking another swaps them immediately and recompiles the forward chain live.
4. **In-Flight Contrast Discipline**: Cockpit HUD elements hug the outer corners in compact riveted brass bezels so 90%+ of the viewport belongs to the twilight dogfight and crimson enemy telegraphs always win contrast.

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
| **Title Screen** | `TitleScreen.tsx` | 6.8 | **8.0** | 7.0 | Painted key-art backdrop + brass SVG title lockup + crimson ignition launch CTA + brass mute dial + walnut visuals switchboard. *(9.0+: animated propeller glint & brass hangar door transition)* |
| **Aerodrome Hangar (Plane Select)** | `PlaneSelectScreen.tsx` | 4.6 | **8.2** | 7.0 | Sunlit wooden hangar backdrop, 4 stitched-leather dossier tabs (brass padlock on locked Moth), slanted mahogany clipboard with cyanotype blueprint, sunlit plane turntable, rotary Ascension dial & crimson ignition button. *(9.0+: unique hand-painted side-profile art per airframe)* |
| **War-Room Sky Chart** | `RunMapScreen.tsx` | 4.8 | **8.4** | 7.0 | Weathered parchment nautical chart clamped to mahogany table, curved sepia ink dotted routes, embossed enamel-and-brass node pins, crimson wax-sealed Boss medallion, ink legend. *(9.0+: animated biplane pin flying along chosen ink edge)* |
| **Combat Cockpit HUD** | `HudOverlay.tsx` | 5.2 | **8.1** | 7.0 | Barnaby brass portrait medallion fused into curved crimson enamel Hull & sky-blue Shield bars, glowing amber Barrel-Roll pilot lamps, winged crimson/brass Boss plaque, machined brass audio/pause dials, rotary barrel cylinder indicator. *(9.0+: live rotating cylinder animation synced to cast block cursor)* |
| **Workbench Draft & Spoils** | `NodeRewardModal.tsx` | 4.5 | **8.2** | 7.0 | Tungsten-lit hangar workbench backdrop, painted crimson swallowtail ribbon, 3 riveted brass-and-parchment Ordnance Cards with recessed bore crests, golden `FUSE TO +` wax seals, cyanotype Tune-Up cards. *(9.0+: unique painted gouache card illustration per module archetype)* |
| **Act Boss Expansion & Retrofit** | `BossRewardModal.tsx` | 4.7 | **7.9** | 7.0 | Workbench backdrop, crimson ribbon with `+2 Barrel Chambers` badge, 3 riveted cyanotype Structural Retrofit blueprint cards with gold `INSTALLED` wax seal, ignition `Ascend` CTA. *(9.0+: animated brass chamber riveting unlock sequence)* |
| **Gilded Baron's Sky Bazaar** | `RunBazaarModal.tsx` | 5.0 | **8.0** | 7.0 | Painted lantern-lit Bazaar barge backdrop, Gilded Baron brass portrait medallion, crimson ribbon, riveted parchment counter cards with stamped Scrip tags and gold `FUSE TO +` seals. *(9.0+: animated lantern flicker & brass coin clink particle on purchase)* |
| **Barnaby's Field Hangar** | `FieldHangarModal.tsx` | 4.6 | **7.8** | 7.0 | Painted workshop backdrop, Barnaby mechanic medallion, 3 riveted parchment service order cards, interactive rack highlight for `+` tuning & cyanotype Tune-Up cards. *(9.0+: anvil spark burst on module `+` tune)* |
| **Pause, Victory & Defeat Logbook** | `EndModal.tsx` | 5.1 | **7.6** | 7.0 | Riveted walnut cockpit logbook panel, crimson ribbon header, Barnaby mood portrait, aged parchment stats ledger, ignition restart CTA. *(9.0+: stamped ink victory/defeat wax crest over full run timeline)* |
| **Cockpit Switchboard (Settings)** | `SettingsModal.tsx` | 5.0 | **7.4** | 7.0 | Riveted walnut panel, wooden supply-crate toggle tiles, circular brass close dial, tactile crimson confirmation lever for logbook wipe. *(9.0+: physical brass toggle-switch lever graphics)* |

### Standalone UI Elements Scorecard

| Standalone Element | Component | Pre-Redesign | Current Score | Target | Key Tactile Upgrade & Next Step to 9.0+ |
|---|---|---:|---:|---:|---|
| **Pinned Brass Barrel Rack & Leather Reserve** | `PinnedBarrelDock.tsx` | 5.0 | **8.5** | 7.0 | Cast-brass chamber shells connected by a continuous copper trigger conduit pipe, recessed dark bores, `+` brass stamps, 2 stitched leather Wing Reserve pouches, floating parchment inspection slip. *(9.0+: live glowing electric/flame conduit pulses along triggered links)* |
| **Stitched Leather Flight Strip & Relic Charms** | `TactileChrome.tsx` (`FlightStripBar`) | 4.8 | **8.1** | 7.0 | Saddle-leather stitched top strap, Barnaby brass medallion, enamel Hull bar, stamped Scrip purse, dangling round brass Relic charms with parchment hover plaques. *(9.0+: custom engraved vector icon inside every relic charm)* |
| **Crimson Swallowtail Ribbon & Wax Seals** | `TactileChrome.tsx` (`CrimsonRibbonBanner`, `WaxSealStamp`) | — *(new)* | **8.2** | 7.0 | Painted 1930s swallowtail crimson-and-gold victory/section banners and embossed gold/crimson wax seals for `FUSE TO +` and `INSTALLED`. |
| **Aviator Clipboard & Cyanotype Blueprint** | `PlaneSelectScreen.tsx` / `index.css` | — *(new)* | **8.0** | 7.0 | Mahogany clipboard with metallic spring clip holding grid-lined cyanotype blueprints and parchment spec dials. |
| **Radio Chatter Transmissions** | `RadioChatterOverlay.tsx` | 7.2 | **7.6** | 7.0 | Existing painted animated speaker portraits + brass VU meter bars harmonize directly with the brass/walnut cockpit theme. |
| **Bespoke Aviation Micro-Emblems** | `ItemTypeIcon.tsx` / `BrassScripIcon.tsx` | 7.0 | **7.5** | 7.0 | Custom 1930s shells, vernier gears, triple-fan barrels, chain relays, and octagonal stamped Brass Scrip coins. |

**Feature Family #9 Summary**: All **10 screens** and **6 standalone UI elements** exceed the **7.0 target** (average **8.0 / 10**, lowest **7.4 / 10**, highest **8.5 / 10**).

### Mobile Usability Guarantees (Portrait `375×812` & Landscape `844×390`)
- **True Dynamic Viewport & Safe Areas**: `viewport-fit=cover`, `100dvh` root framing, and `env(safe-area-inset-*)` padding prevent notch or home-indicator clipping in both orientations.
- **Adaptive Portrait Sky Chart**: Switches from wide `920×430` war-room spread to tall `420×520` portrait chart with generous invisible touch hit-circles (`r + 14`) so every pin is thumb-tappable and legible without horizontal scrolling.
- **Single-Row Collapsible Barrel Rack**: Combines brass chambers and stitched leather Wing Reserve pouches on one horizontal rail with a mobile `Hide/Show` toggle and a tap-to-inspect parchment slip containing explicit touch-sized `Jettison` and `Done` buttons.
- **Mobile Landscape Combat HUD**: Always-visible Boss HP and Sky Event bar across all widths, `44×44px` brass Audio/Pause dials, compact top-left gauge housing, and a `68×68px` thumb `ROLL` button with live recharge fill and multi-charge readout (`×2`).
- **Zero Scroll-Clipped Menus**: `items-start lg:items-center` on Aerodrome Hangar, 2×2 compact plane dossier tabs on phones, tap-to-inspect Relic charms in `FlightStripBar`, and a matching 1930s riveted walnut `RotateToLandscapeOverlay`.

