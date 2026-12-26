import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createHeadlessCanvas,
  installHeadlessBrowserGlobals,
} from '../../../scripts/lib/headlessEngine';
import {
  attachFocusLossPause,
  shouldAutoPauseOnFocusLoss,
} from '../../hooks/useAutoPauseOnBlur';
import { DEFAULT_BIOME_ACT } from '../biomes';
import { WinghoundEngine } from '../engine';
import type { InputSnapshotView } from '../inputController';
import { renderGameWorld } from '../renderer';
import { createSpriteAtlas } from '../sprites';
import type { VisualSettings } from '../types';

const IDLE_INPUT: InputSnapshotView = {
  autoAimEnabled: false,
  hasMouseMoved: false,
  usedTouchInput: false,
  mouseWorldX: 0,
  mouseWorldY: 0,
  mouseHoverTargetId: -1,
  moveTouch: null,
  aimTouch: null,
};

const BASE_VISUAL_SETTINGS: VisualSettings = {
  projectileOutlines: false,
  showHitboxCore: false,
  playerProjectileOpacity: 0.9,
  screenShake: true,
  reducedFlash: false,
};

describe('Screen Shake visual setting', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('propagates screenShake via WinghoundEngine.setVisualSettings and skips camera offset when off', () => {
    installHeadlessBrowserGlobals();
    const canvas = createHeadlessCanvas(1280, 720);
    const ctx = canvas.getContext('2d')!;
    const translates: Array<[number, number]> = [];
    const origTranslate = ctx.translate;
    ctx.translate = (x: number, y: number) => {
      translates.push([x, y]);
      origTranslate.call(ctx, x, y);
    };

    const engine = new WinghoundEngine(canvas, {
      onHudUpdate: () => {},
      onVictoryReady: () => {},
      onGameOver: () => {},
    });

    try {
      const atlas = createSpriteAtlas();
      const viewport = { viewScale: 1, viewOffsetX: 24, viewOffsetY: 12, dpr: 1 };

      // Default world state has screen shake enabled
      expect(engine.world.screenShake).toBe(true);

      // Force deterministic non-zero shake
      vi.spyOn(Math, 'random').mockReturnValue(0.95);
      engine.world.shakeMagnitude = 10;

      // With screenShake enabled, the first viewport translate includes camera shake offset
      translates.length = 0;
      renderGameWorld(
        ctx,
        1280,
        720,
        engine.world,
        atlas,
        DEFAULT_BIOME_ACT,
        viewport,
        IDLE_INPUT,
        { running: true, paused: false },
        null
      );
      expect(translates.length).toBeGreaterThan(0);
      expect(translates[0][0]).toBeCloseTo(24 + 9, 5);
      expect(translates[0][1]).toBeCloseTo(12 + 9, 5);

      // Turn screenShake off via the engine API
      engine.setVisualSettings({ ...BASE_VISUAL_SETTINGS, screenShake: false });
      expect(engine.world.screenShake).toBe(false);

      translates.length = 0;
      renderGameWorld(
        ctx,
        1280,
        720,
        engine.world,
        atlas,
        DEFAULT_BIOME_ACT,
        viewport,
        IDLE_INPUT,
        { running: true, paused: false },
        null
      );
      expect(translates.length).toBeGreaterThan(0);
      expect(translates[0]).toEqual([24, 12]);

      // Turning it back on restores camera shake immediately
      engine.setVisualSettings({ ...BASE_VISUAL_SETTINGS, screenShake: true });
      expect(engine.world.screenShake).toBe(true);

      translates.length = 0;
      renderGameWorld(
        ctx,
        1280,
        720,
        engine.world,
        atlas,
        DEFAULT_BIOME_ACT,
        viewport,
        IDLE_INPUT,
        { running: true, paused: false },
        null
      );
      expect(translates[0][0]).toBeCloseTo(24 + 9, 5);
      expect(translates[0][1]).toBeCloseTo(12 + 9, 5);
    } finally {
      engine.destroy();
    }
  });
});

describe('Focus-loss auto-pause', () => {
  it('only enables auto-pause during active, unblocked combat', () => {
    expect(
      shouldAutoPauseOnFocusLoss({
        inCombat: true,
        paused: false,
        dialogueBlocked: false,
      })
    ).toBe(true);

    // Outside combat
    expect(
      shouldAutoPauseOnFocusLoss({
        inCombat: false,
        paused: false,
        dialogueBlocked: false,
      })
    ).toBe(false);

    // Already paused
    expect(
      shouldAutoPauseOnFocusLoss({
        inCombat: true,
        paused: true,
        dialogueBlocked: false,
      })
    ).toBe(false);

    // Held by blocking boss dialogue
    expect(
      shouldAutoPauseOnFocusLoss({
        inCombat: true,
        paused: false,
        dialogueBlocked: true,
      })
    ).toBe(false);

    // Gated by rotate-to-landscape overlay
    expect(
      shouldAutoPauseOnFocusLoss({
        inCombat: true,
        paused: false,
        dialogueBlocked: false,
        rotateGateActive: true,
      })
    ).toBe(false);
  });

  it('pauses on window blur and hidden visibilitychange, and cleans up listeners', () => {
    const winListeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
    const docListeners = new Map<string, Set<EventListenerOrEventListenerObject>>();

    const mockWin = {
      addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
        const set = winListeners.get(type) ?? new Set();
        set.add(fn);
        winListeners.set(type, set);
      },
      removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
        winListeners.get(type)?.delete(fn);
      },
    };

    const mockDoc = {
      hidden: false,
      addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
        const set = docListeners.get(type) ?? new Set();
        set.add(fn);
        docListeners.set(type, set);
      },
      removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
        docListeners.get(type)?.delete(fn);
      },
    };

    const fire = (
      map: Map<string, Set<EventListenerOrEventListenerObject>>,
      type: string
    ) => {
      for (const listener of map.get(type) ?? []) {
        if (typeof listener === 'function') listener({} as Event);
      }
    };

    const onPause = vi.fn();
    const detach = attachFocusLossPause(onPause, mockWin, mockDoc);

    // Alt-tab / window blur pauses combat
    fire(winListeners, 'blur');
    expect(onPause).toHaveBeenCalledTimes(1);

    // Returning visibility does not trigger pause
    mockDoc.hidden = false;
    fire(docListeners, 'visibilitychange');
    expect(onPause).toHaveBeenCalledTimes(1);

    // Switching tabs / hiding page pauses combat
    mockDoc.hidden = true;
    fire(docListeners, 'visibilitychange');
    expect(onPause).toHaveBeenCalledTimes(2);

    // After cleanup, neither event fires onPause
    detach();
    fire(winListeners, 'blur');
    fire(docListeners, 'visibilitychange');
    expect(onPause).toHaveBeenCalledTimes(2);
  });
});
