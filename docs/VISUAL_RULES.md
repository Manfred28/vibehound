# Visual Readability & Gouache Craft Rules (`VISUAL_RULES`)

1. **Critters First**: Preserve all hand-painted 1930s gouache portraits, sprites, scarves, and backdrops under `src/assets/images/` and `src/game/rendering/*`.
2. **Hazard Layering**: All arena hazards register in `HAZARD_REGISTRY` (`src/game/engine/hazardRegistry.ts`) so simulation phases, depth-ordered rendering, and encounter resets stay synchronized.
3. **Contrast & Opacity**: Enemy bullets and 3-shape hazard telegraphs always render above friendly fire effects. Player projectile opacity and hitbox core visibility remain configurable in Settings.
4. **Zero-Telemetry Clean UI**: No debug logs, raw spreadsheet stat dumps, or AI slop badges in gameplay overlays.
