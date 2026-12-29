import { describe, expect, it } from 'vitest';
import { InputController } from '../inputController';

function createFakeCanvas(width: number, height: number) {
  const listeners = new Map<string, Set<(e: unknown) => void>>();
  const canvas = {
    style: { touchAction: '' },
    getBoundingClientRect: () => ({ left: 0, top: 0, width, height, right: width, bottom: height }),
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener: (type: string, fn: (e: unknown) => void) => {
      listeners.get(type)?.delete(fn);
    },
    setPointerCapture: () => {},
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    dispatch: (type: string, event: unknown) => {
      listeners.get(type)?.forEach((fn) => fn(event));
    },
  };
  return canvas;
}

function createFakeWindow() {
  const listeners = new Map<string, Set<(e: unknown) => void>>();
  return {
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener: (type: string, fn: (e: unknown) => void) => {
      listeners.get(type)?.delete(fn);
    },
    dispatch: (type: string, event: unknown) => {
      listeners.get(type)?.forEach((fn) => fn(event));
    },
  };
}

describe('InputController mobile touch movement', () => {
  it('locks canvas touchAction and moves from a single thumb anywhere on the screen', () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    const fakeWindow = createFakeWindow();
    (globalThis as { window: unknown }).window = fakeWindow;

    try {
      const canvas = createFakeCanvas(390, 720);
      const ctrl = new InputController(
        canvas as unknown as HTMLCanvasElement,
        () => ({ viewScale: 0.5, viewOffsetX: 0, viewOffsetY: 0, dpr: 2 }),
        () => true,
        () => 0
      );

      expect(canvas.style.touchAction).toBe('none');

      // Right-handed player touches the right half of a phone screen to move.
      canvas.dispatch('pointerdown', {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 300,
        clientY: 540,
        preventDefault: () => {},
      });
      fakeWindow.dispatch('pointermove', {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 350,
        clientY: 540,
        preventDefault: () => {},
      });

      const move = ctrl.computeMovement();
      expect(move.moveX).toBeGreaterThan(0.8);
      expect(Math.abs(move.moveY)).toBeLessThan(0.05);

      // Second simultaneous finger engages manual aim without cancelling movement.
      canvas.dispatch('pointerdown', {
        pointerType: 'touch',
        pointerId: 2,
        clientX: 90,
        clientY: 540,
        preventDefault: () => {},
      });
      fakeWindow.dispatch('pointermove', {
        pointerType: 'touch',
        pointerId: 2,
        clientX: 90,
        clientY: 480,
        preventDefault: () => {},
      });

      const view = ctrl.getView();
      expect(view.moveTouch?.id).toBe(1);
      expect(view.aimTouch?.id).toBe(2);
      expect(view.aimTouch?.engaged).toBe(true);

      // Normal steering drag (80px) keeps the stick base anchored so it doesn't drift across the screen.
      fakeWindow.dispatch('pointermove', {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 380,
        clientY: 540,
        preventDefault: () => {},
      });
      expect(ctrl.getView().moveTouch!.originX).toBe(300);

      // Only a very far drag past the leash gently pulls the origin along so reversals stay snappy.
      fakeWindow.dispatch('pointermove', {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 450,
        clientY: 540,
        preventDefault: () => {},
      });
      expect(ctrl.getView().moveTouch!.originX).toBeGreaterThan(300);
      expect(ctrl.getView().moveTouch!.originX).toBeLessThan(360);

      ctrl.destroy();
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it('triggers Barrel-Roll on quick double-tap when enabled, and ignores drags or disabled setting', () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    const fakeWindow = createFakeWindow();
    (globalThis as { window: unknown }).window = fakeWindow;

    try {
      const canvas = createFakeCanvas(390, 720);
      const ctrl = new InputController(
        canvas as unknown as HTMLCanvasElement,
        () => ({ viewScale: 0.5, viewOffsetX: 0, viewOffsetY: 0, dpr: 2 }),
        () => true,
        () => 0
      );

      // Quick tap 1 -> tap 2 within 320ms and 72px triggers dash.
      canvas.dispatch('pointerdown', {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 200,
        clientY: 400,
        timeStamp: 1000,
        preventDefault: () => {},
      });
      fakeWindow.dispatch('pointerup', {
        type: 'pointerup',
        pointerType: 'touch',
        pointerId: 1,
        clientX: 202,
        clientY: 401,
        timeStamp: 1070,
      });
      expect(ctrl.consumeDashPressed()).toBe(false);

      canvas.dispatch('pointerdown', {
        pointerType: 'touch',
        pointerId: 2,
        clientX: 210,
        clientY: 405,
        timeStamp: 1200,
        preventDefault: () => {},
      });
      expect(ctrl.consumeDashPressed()).toBe(true);

      // Third quick tap right after should NOT double-fire without a fresh tap pair.
      fakeWindow.dispatch('pointerup', {
        type: 'pointerup',
        pointerType: 'touch',
        pointerId: 2,
        clientX: 210,
        clientY: 405,
        timeStamp: 1260,
      });
      canvas.dispatch('pointerdown', {
        pointerType: 'touch',
        pointerId: 3,
        clientX: 212,
        clientY: 406,
        timeStamp: 1350,
        preventDefault: () => {},
      });
      expect(ctrl.consumeDashPressed()).toBe(false);

      // Disabling double-tap suppresses the gesture.
      ctrl.setTouchDodgeOptions({ doubleTap: false, swipe: false });
      fakeWindow.dispatch('pointerup', {
        type: 'pointerup',
        pointerType: 'touch',
        pointerId: 3,
        clientX: 212,
        clientY: 406,
        timeStamp: 1400,
      });
      canvas.dispatch('pointerdown', {
        pointerType: 'touch',
        pointerId: 4,
        clientX: 212,
        clientY: 406,
        timeStamp: 1500,
        preventDefault: () => {},
      });
      expect(ctrl.consumeDashPressed()).toBe(false);

      ctrl.destroy();
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it('triggers directional Barrel-Roll on a quick swipe when swipe dodge is enabled', () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    const fakeWindow = createFakeWindow();
    (globalThis as { window: unknown }).window = fakeWindow;

    try {
      const canvas = createFakeCanvas(390, 720);
      const ctrl = new InputController(
        canvas as unknown as HTMLCanvasElement,
        () => ({ viewScale: 0.5, viewOffsetX: 0, viewOffsetY: 0, dpr: 2 }),
        () => true,
        () => 0
      );

      // Off by default: fast flick should not dash.
      canvas.dispatch('pointerdown', {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 150,
        clientY: 400,
        timeStamp: 1000,
        preventDefault: () => {},
      });
      fakeWindow.dispatch('pointermove', {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 220,
        clientY: 400,
        timeStamp: 1060,
        preventDefault: () => {},
      });
      expect(ctrl.consumeDashInput().pressed).toBe(false);
      fakeWindow.dispatch('pointerup', {
        type: 'pointerup',
        pointerType: 'touch',
        pointerId: 1,
        clientX: 220,
        clientY: 400,
        timeStamp: 1080,
      });

      // Enabled: fast upward flick dashes straight up with normalized direction.
      ctrl.setTouchDodgeOptions({ doubleTap: false, swipe: true });
      canvas.dispatch('pointerdown', {
        pointerType: 'touch',
        pointerId: 2,
        clientX: 150,
        clientY: 400,
        timeStamp: 2000,
        preventDefault: () => {},
      });
      fakeWindow.dispatch('pointermove', {
        pointerType: 'touch',
        pointerId: 2,
        clientX: 150,
        clientY: 330,
        timeStamp: 2070,
        preventDefault: () => {},
      });
      const dash = ctrl.consumeDashInput();
      expect(dash.pressed).toBe(true);
      expect(Math.abs(dash.dirX ?? 1)).toBeLessThan(0.05);
      expect(dash.dirY).toBeLessThan(-0.95);

      // Slow steering drag should NOT trigger swipe dodge.
      fakeWindow.dispatch('pointerup', {
        type: 'pointerup',
        pointerType: 'touch',
        pointerId: 2,
        clientX: 150,
        clientY: 330,
        timeStamp: 2100,
      });
      canvas.dispatch('pointerdown', {
        pointerType: 'touch',
        pointerId: 3,
        clientX: 150,
        clientY: 400,
        timeStamp: 3000,
        preventDefault: () => {},
      });
      fakeWindow.dispatch('pointermove', {
        pointerType: 'touch',
        pointerId: 3,
        clientX: 210,
        clientY: 400,
        timeStamp: 3350,
        preventDefault: () => {},
      });
      expect(ctrl.consumeDashInput().pressed).toBe(false);

      ctrl.destroy();
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
