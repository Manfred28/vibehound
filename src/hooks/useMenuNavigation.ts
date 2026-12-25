import { useEffect } from 'react';
import { pickInDirection, type NavDirection } from '../ui/menuNavigation';

const ARROWS: Record<string, NavDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** The front-most menu: open dialogs and screens layered over the chart come last in the DOM. */
function topLayer(): ParentNode {
  const layers = document.querySelectorAll<HTMLElement>('[data-ui-layer], [role="dialog"]');
  return layers.length > 0 ? layers[layers.length - 1] : document;
}

function visibleControls(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button:not(:disabled), input, summary')].filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0
  );
}

/** Arrow keys move between menu controls; 1-9 press the control marked with that `data-hotkey`. */
export function useMenuNavigation(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const active = document.activeElement;
      if (active instanceof HTMLInputElement) return;

      if (/^[1-9]$/.test(e.key)) {
        const target = topLayer().querySelector<HTMLElement>(
          `[data-hotkey="${e.key}"]:not(:disabled)`
        );
        if (target && !e.repeat) {
          e.preventDefault();
          target.click();
        }
        return;
      }

      const dir = ARROWS[e.key];
      if (!dir) return;
      const controls = visibleControls(topLayer());
      if (controls.length === 0) return;
      e.preventDefault();
      const current = controls.find((el) => el === active);
      if (!current) {
        (controls.find((el) => el.hasAttribute('data-hotkey')) ?? controls[0]).focus();
        return;
      }
      const others = controls.filter((el) => el !== current);
      const idx = pickInDirection(
        current.getBoundingClientRect(),
        others.map((el) => el.getBoundingClientRect()),
        dir
      );
      if (idx >= 0) others[idx].focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
