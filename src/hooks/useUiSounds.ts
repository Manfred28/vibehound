import { useEffect } from 'react';
import { soundEngine } from '../game/audio';

/**
 * Gives every button a latch click. Controls that play their own sound opt out with
 * `data-sfx="none"`.
 */
export function useUiSounds(): void {
  useEffect(() => {
    let lastHovered: Element | null = null;
    const control = (e: Event) =>
      e.target instanceof Element
        ? e.target.closest('button:not(:disabled), summary')
        : null;

    const onClick = (e: MouseEvent) => {
      const el = control(e);
      if (!el) return;
      soundEngine.unlock();
      if (el.getAttribute('data-sfx') !== 'none') soundEngine.playUiLatch();
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const el = control(e);
      if (el && el !== lastHovered) soundEngine.playUiTick();
      lastHovered = el;
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerover', onOver);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerover', onOver);
    };
  }, []);
}
