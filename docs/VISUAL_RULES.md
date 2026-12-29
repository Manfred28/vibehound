# Visual Readability & Gouache Craft Rules (`VISUAL_RULES`)

1. **Critters First**: Preserve all hand-painted 1930s gouache portraits, sprites, scarves, and backdrops under `src/assets/images/` and `src/game/rendering/*`.
2. **Hazard Layering**: All arena hazards register in `HAZARD_REGISTRY` (`src/game/engine/hazardRegistry.ts`) so simulation phases, depth-ordered rendering, and encounter resets stay synchronized.
3. **Contrast & Opacity**: Enemy bullets and 3-shape hazard telegraphs always render above friendly fire effects. Fire zones burn under the enemies with only a light veil of flames in front (`rendering/fireZoneRenderer.ts`), and stacked fires are dimmed. Player projectile opacity and hitbox core visibility remain configurable in Settings.
4. **Zero-Telemetry Clean UI**: No debug logs, raw spreadsheet stat dumps, or AI slop badges in gameplay overlays.
5. **Brackets Mean It Bounces**: Every enemy shot with a wall bounce left wears two turning brackets, and loses them when it bounces. The wall shows where it lands and which way it leaves from `1.5s` before, or from launch for aimed bank shots (`isBankShot`). Volleys mark only the 4 shots closest to landing. This lives in `src/game/rendering/bounceMarkers.ts` and reads `bouncesRemaining`, so new bouncing attacks get it for free. Return to Sender keeps its own pale look.
6. **Three-Moment Motion (Anticipation → Execution → Recovery)**: Every deliberate combat action, death/state transition, and one-shot UI animation must visibly read across three beats:
   - **Anticipation**: Wind-up, tuck, crouch, pull-back, charge glint, or telegraph before force is released.
   - **Execution**: The active strike, 360° barrel-roll, burst, slam, or transition carrying momentum.
   - **Recovery**: Recoil kick, wing-leveling spring, overshoot settle, smoke/cooling tail, or boss lull returning to rest.
   Scale the beat lengths to the action's cadence: responsive player inputs (barrel-roll, button clicks, chamber swaps) start execution immediately with micro-anticipation folded into the opening frames so input is never delayed (`UI_UX_RULES` #8), and `prefers-reduced-motion` turns off decorative motion cleanly.

