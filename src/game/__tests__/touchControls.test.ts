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

      // Long drag pulls the floating origin along so reversing direction stays snappy.
      fakeWindow.dispatch('pointermove', {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 380,
        clientY: 540,
        preventDefault: () => {},
      });
      expect(ctrl.getView().moveTouch!.originX).toBeGreaterThan(300);

      ctrl.destroy();
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
