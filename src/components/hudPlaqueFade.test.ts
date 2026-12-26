import { describe, expect, it } from 'vitest';
import type { WaveModifierHudInfo } from '../game/types';
import {
  getTopPlaqueKey,
  getTopPlaqueVisibility,
  nextTopPlaqueFadeState,
  TOP_PLAQUE_FADE_SEC,
  TOP_PLAQUE_HOLD_SEC,
  type TopPlaqueFadeState,
} from './hudPlaqueFade';

const BAD_CHEMISTRY: WaveModifierHudInfo = {
  id: 'flight_log',
  name: 'Bad Chemistry',
  shortRule: 'Five drops of acid open a plate.',
  staysWithBoss: true,
};

const HOLD_THE_LINE: WaveModifierHudInfo = {
  id: 'hold_the_line',
  name: 'Hold the Line',
  shortRule: 'Stay inside beacon to charge',
  statusLabel: 'HOLDING',
  progress: 0.4,
};

const FLAK_BARRAGE: WaveModifierHudInfo = {
  id: 'flak_barrage',
  name: 'Flak Barrage',
  shortRule: 'Weave through heavy anti-air artillery salvos',
  statusLabel: '2 Incoming',
};

describe('hudPlaqueFade', () => {
  it('fades out and hides static rule plaques after the hold window', () => {
    const initial: TopPlaqueFadeState = { key: null, shownAtSec: 0 };
    const state = nextTopPlaqueFadeState(initial, getTopPlaqueKey(BAD_CHEMISTRY), 0);

    expect(getTopPlaqueVisibility(BAD_CHEMISTRY, state, 0)).toEqual({
      fadingOut: false,
      hidden: false,
      hideRule: false,
    });
    expect(getTopPlaqueVisibility(BAD_CHEMISTRY, state, TOP_PLAQUE_HOLD_SEC - 0.1)).toEqual({
      fadingOut: false,
      hidden: false,
      hideRule: false,
    });
    expect(getTopPlaqueVisibility(BAD_CHEMISTRY, state, TOP_PLAQUE_HOLD_SEC)).toEqual({
      fadingOut: true,
      hidden: false,
      hideRule: false,
    });
    expect(
      getTopPlaqueVisibility(
        BAD_CHEMISTRY,
        state,
        TOP_PLAQUE_HOLD_SEC + TOP_PLAQUE_FADE_SEC + 0.2,
      ),
    ).toEqual({
      fadingOut: true,
      hidden: true,
      hideRule: false,
    });
  });

  it('fades out non-gauge wave modifiers even when statusLabel updates', () => {
    const state = nextTopPlaqueFadeState(
      { key: null, shownAtSec: 0 },
      getTopPlaqueKey(FLAK_BARRAGE),
      0,
    );
    const updatedStatus: WaveModifierHudInfo = { ...FLAK_BARRAGE, statusLabel: '5 Incoming' };
    const nextState = nextTopPlaqueFadeState(state, getTopPlaqueKey(updatedStatus), 6);
    expect(nextState).toBe(state);
    expect(getTopPlaqueVisibility(updatedStatus, nextState, 6).hidden).toBe(true);
  });

  it('keeps live-gauge plaques visible while hiding their explanatory rule after the hold window', () => {
    const state = nextTopPlaqueFadeState(
      { key: null, shownAtSec: 0 },
      getTopPlaqueKey(HOLD_THE_LINE),
      0,
    );
    expect(getTopPlaqueVisibility(HOLD_THE_LINE, state, 1)).toEqual({
      fadingOut: false,
      hidden: false,
      hideRule: false,
    });
    expect(getTopPlaqueVisibility(HOLD_THE_LINE, state, TOP_PLAQUE_HOLD_SEC + 5)).toEqual({
      fadingOut: false,
      hidden: false,
      hideRule: true,
    });
  });

  it('resets the hold window when the plaque text changes or combat restarts', () => {
    const first = nextTopPlaqueFadeState(
      { key: null, shownAtSec: 0 },
      getTopPlaqueKey(BAD_CHEMISTRY),
      10,
    );
    const bossChemistry: WaveModifierHudInfo = {
      ...BAD_CHEMISTRY,
      shortRule: 'Three plates. A new one is sealed for ten seconds.',
    };
    const changed = nextTopPlaqueFadeState(first, getTopPlaqueKey(bossChemistry), 20);
    expect(changed.shownAtSec).toBe(20);
    expect(getTopPlaqueVisibility(bossChemistry, changed, 21).fadingOut).toBe(false);

    const restarted = nextTopPlaqueFadeState(changed, getTopPlaqueKey(bossChemistry), 0);
    expect(restarted.shownAtSec).toBe(0);
    expect(getTopPlaqueVisibility(bossChemistry, restarted, 0).fadingOut).toBe(false);
  });
});
