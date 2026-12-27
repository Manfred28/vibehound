# Visual Readability & Gouache Craft Rules (`VISUAL_RULES`)

1. **Critters First**: Preserve all hand-painted 1930s gouache portraits, sprites, scarves, and backdrops under `src/assets/images/` and `src/game/rendering/*`.
2. **Hazard Layering**: All arena hazards register in `HAZARD_REGISTRY` (`src/game/engine/hazardRegistry.ts`) so simulation phases, depth-ordered rendering, and encounter resets stay synchronized.
3. **Contrast & Opacity**: Enemy bullets and 3-shape hazard telegraphs always render above friendly fire effects. Fire zones burn under the enemies with only a light veil of flames in front (`rendering/fireZoneRenderer.ts`), and stacked fires are dimmed. Player projectile opacity and hitbox core visibility remain configurable in Settings.
4. **Zero-Telemetry Clean UI**: No debug logs, raw spreadsheet stat dumps, or AI slop badges in gameplay overlays.
5. **Brackets Mean It Bounces**: Every enemy shot with a wall bounce left wears two turning brackets, and loses them when it bounces. The wall shows where it lands and which way it leaves from `1.5s` before, or from launch for aimed bank shots (`isBankShot`). Volleys mark only the 4 shots closest to landing. This lives in `src/game/rendering/bounceMarkers.ts` and reads `bouncesRemaining`, so new bouncing attacks get it for free. Return to Sender keeps its own pale look.
