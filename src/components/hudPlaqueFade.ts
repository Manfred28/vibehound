import type { WaveModifierHudInfo } from '../game/types';

/** Seconds of active combat a top-center plaque stays at full visibility before fading out. */
export const TOP_PLAQUE_HOLD_SEC = 4.5;

/** Duration of the CSS opacity fade-out in seconds (matches `duration-700`). */
export const TOP_PLAQUE_FADE_SEC = 0.7;

export interface TopPlaqueFadeState {
  /** Identity key of the plaque currently being timed, or null if none. */
  key: string | null;
  /** `combatElapsedSec` when this plaque was first shown. */
  shownAtSec: number;
}

export interface TopPlaqueVisibility {
  /** Whether the plaque itself should be faded to opacity-0. */
  fadingOut: boolean;
  /** Whether the plaque has finished fading out and can be unmounted. */
  hidden: boolean;
  /** Whether the explanatory `shortRule` subtitle should fade/collapse (keeps live-gauge plaques slim). */
  hideRule: boolean;
}

export function getTopPlaqueKey(mod: WaveModifierHudInfo | null): string | null {
  if (!mod) return null;
  return `${mod.id}:${mod.name}:${mod.shortRule ?? ''}`;
}

/**
 * Plaques with a live numeric progress bar (clocks, barge hull, engine fuel, beat meter,
 * Hold the Line beacon charge) stay visible while active; everything else fades out after a bit.
 */
export function hasLivePlaqueGauge(mod: WaveModifierHudInfo): boolean {
  return typeof mod.progress === 'number';
}

export function nextTopPlaqueFadeState(
  prev: TopPlaqueFadeState,
  key: string | null,
  combatElapsedSec: number,
): TopPlaqueFadeState {
  if (key === null) {
    return prev.key === null ? prev : { key: null, shownAtSec: 0 };
  }
  if (prev.key !== key || combatElapsedSec < prev.shownAtSec) {
    return { key, shownAtSec: combatElapsedSec };
  }
  return prev;
}

export function getTopPlaqueVisibility(
  mod: WaveModifierHudInfo | null,
  fadeState: TopPlaqueFadeState,
  combatElapsedSec: number,
): TopPlaqueVisibility {
  if (!mod) {
    return { fadingOut: false, hidden: true, hideRule: true };
  }
  const ageSec = Math.max(0, combatElapsedSec - fadeState.shownAtSec);
  const pastHold = ageSec >= TOP_PLAQUE_HOLD_SEC;
  if (hasLivePlaqueGauge(mod)) {
    return {
      fadingOut: false,
      hidden: false,
      hideRule: pastHold,
    };
  }
  return {
    fadingOut: pastHold,
    hidden: ageSec >= TOP_PLAQUE_HOLD_SEC + TOP_PLAQUE_FADE_SEC + 0.15,
    hideRule: false,
  };
}
